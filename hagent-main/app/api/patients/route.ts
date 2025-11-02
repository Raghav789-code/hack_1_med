import { NextResponse } from 'next/server';
import { db } from "@/app/db/server";
import { appointments, users } from '@/app/schema';
import { v4 as uuidv4 } from 'uuid';
import { generateTreatment } from '@/app/helpers/nebius';
import { eq } from 'drizzle-orm';
import { waitUntil } from "@vercel/functions";

const generateQuestionsInBackground = async (response: {
    patientReason: string;
    appointmentId: number
}) => {
    const patientReason = response.patientReason;
    const appointmentId = response.appointmentId;
    try {
        const appointment = await db.select()
            .from(appointments)
            .where(eq(appointments.id, appointmentId));

        if (!appointment) {
            return NextResponse.json(
                { error: 'Appointment not found' },
                { status: 404 }
            );
        }
        const treatment = await generateTreatment(patientReason);
        await db.update(appointments)
            .set({ aiResponse: JSON.stringify(treatment) })
            .where(eq(appointments.id, appointmentId));

        return NextResponse.json({ treatment });
    } catch (error) {
        console.error('Error fetching appointment:', error);
        return NextResponse.json(
            { error: 'Failed to fetch appointment' },
            { status: 500 }
        );
    }
}


export async function POST(request: Request) {
    try {
        const data = await request.json();

        if (!data.doctorId) {
            return NextResponse.json(
                { error: 'Doctor is not assinged. Please assign a doctor to the receptionist' },
                { status: 400 }
            );
        }

        const patientId = uuidv4();

        // Create the patient record
        const patient = await db.insert(users).values({
            name: data.name,
            userId: patientId,
            email: data.email,
            role: 'patient',
            age: parseInt(data.age.toString()),
            gender: data.gender,
            phone: data.phone,
            chronicDiseases: data.chronicDiseases || '',
        });

        const reason = data.reason || 'Initial consultation';

        // Create an appointment for the patient
        const appointment = await db.insert(appointments).values({
            patientId,
            doctorId: data.doctorId,
            receptionistId: data.receptionistId,
            reason: reason,
            initialAIQuestionResponse: JSON.stringify(data.aiResponses),
        }).returning({ id: appointments.id });

        let questionAnswers = '';
        for (const question of data.aiResponses) {
            questionAnswers += `Q: ${question.question}\nA: ${question.answer}\n\n`;
        }

        const symptoms = data.chronicDiseases?.length ? data.chronicDiseases : 'None';
        const symptomsLine = data.chronicDiseases?.length ? `His symptoms are: ${symptoms}.\n` : '';

        const patientReason = `Reason for appointment: ${reason}\n.${symptomsLine}\nWe asked him the following questions and here are his answers:\n${questionAnswers}`;

        waitUntil(generateQuestionsInBackground({ patientReason, appointmentId: appointment[0].id }));

        return NextResponse.json({ patient, appointment });
    } catch (error) {
        console.error('Error creating patient:', error);
        return NextResponse.json(
            { error: 'Failed to create patient' },
            { status: 500 }
        );
    }
}
