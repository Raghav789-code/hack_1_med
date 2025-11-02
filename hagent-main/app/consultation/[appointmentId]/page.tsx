'use client';

import { useSession, useUser } from '@clerk/clerk-react';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { db } from "@/app/db/client";
import { appointments, users, User } from '@/app/schema';
import { eq } from 'drizzle-orm';

interface Patient {
    id: number;
    name: string;
    age: number | null;
    gender: string | null;
    phone: string | null;
    chronicDiseases: string | null;
}

interface Appointment {
    id: number;
    date: Date;
    reason: string;
    patient: Patient;
    aiQuestions?: { question: string; answer: string }[];
    vitals?: {
        bloodPressure: string;
        temperature: string;
        heartRate: string;
        respiratoryRate: string;
        oxygenSaturation: string;
        weight: string;
    };
    followUpDate?: string;
    referral?: string;
    additionalInfo?: string;
}

interface Medication {
    name: string;
    brand: string;
    duration: string;
    frequency: string;
    timing: string;
}

interface DiagnosisDetails {
    tests: string[];
    medicines: {
        medicine_name: string;
        brand_name?: string;
        duration_days: number;
        frequency: string;
        with_food: boolean;
    }[];
}

interface DiagnosisDict {
    [key: string]: DiagnosisDetails;
}
// Common medication options
const DURATION_OPTIONS = [
    '3 days',
    '5 days',
    '7 days',
    '10 days',
    '14 days',
    '1 month',
    '2 months',
    '3 months',
    '6 months',
    'Ongoing',
    'As needed'
];

const FREQUENCY_OPTIONS = [
    'Once daily',
    'Twice daily',
    'Three times daily',
    'Four times daily',
    'Every 4 hours',
    'Every 6 hours',
    'Every 8 hours',
    'Every 12 hours',
    'As needed',
    'Weekly',
    'Once per attack',
    'Max 2 doses per 24 hours'
];

const TIMING_OPTIONS = [
    'Before meals',
    'After meals',
    'With meals',
    'Empty stomach',
    'Morning',
    'Afternoon',
    'Evening',
    'Bedtime',
    'With food',
    'Without food',
    '1 hour before meals',
    'At onset of symptoms'
];

export default function ConsultationPage() {
    const { session } = useSession();
    const { user } = useUser();
    const router = useRouter();
    const params = useParams();
    const [diagnosisDict, setDiagnosisDict] = useState<DiagnosisDict>({});
    const appointmentId = params.appointmentId as string;

    const [appointment, setAppointment] = useState<Appointment | null>(null);
    const [aiSuggestions, setAiSuggestions] = useState<{
        diagnoses: string[];
        tests: string[];
        medications: Medication[];
    }>({ diagnoses: [], tests: [], medications: [] });

    const [editingMedication, setEditingMedication] = useState<number | null>(null);
    const [editingTest, setEditingTest] = useState<number | null>(null);
    const [originalMedication, setOriginalMedication] = useState<Medication | null>(null);
    const [isAddingDiagnosis, setIsAddingDiagnosis] = useState(false);
    const [isAddingTest, setIsAddingTest] = useState(false);
    const [newDiagnosis, setNewDiagnosis] = useState('');
    const [newTest, setNewTest] = useState('');
    const [selectedDiagnosis, setSelectedDiagnosis] = useState<number>(0);

    const [vitals, setVitals] = useState({
        bloodPressure: '',
        temperature: '',
        heartRate: '',
        respiratoryRate: '',
        oxygenSaturation: '',
        weight: ''
    });
    const [followUpDate, setFollowUpDate] = useState('');
    const [referral, setReferral] = useState('');
    const [additionalInfo, setAdditionalInfo] = useState('');

    const [isVitalsOpen, setIsVitalsOpen] = useState(false);
    const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);
    const [isAdditionalInfoOpen, setIsAdditionalInfoOpen] = useState(false);

    const [includeTestsInPrescription, setIncludeTestsInPrescription] = useState(true);

    // Add a state for tracking the button loading state
    const [isCompleting, setIsCompleting] = useState(false);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const dropdowns = document.querySelectorAll('.dropdown-content');
            dropdowns.forEach(dropdown => {
                if (!dropdown.contains(event.target as Node)) {
                    dropdown.classList.add('hidden');
                }
            });
        }

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    useEffect(() => {
        const fetchAppointment = async (appointmentId: string) => {
            try {
                const authToken = await session?.getToken();
                if (!authToken) return;
                const responseArray = await db
                    .$withAuth(authToken)
                    .select({
                        id: appointments.id,
                        patientId: appointments.patientId,
                        doctorId: appointments.doctorId,
                        receptionistId: appointments.receptionistId,
                        created_at: appointments.created_at,
                        updated_at: appointments.updated_at,
                        reason: appointments.reason,
                        aiResponse: appointments.aiResponse,
                        initialAIQuestionResponse: appointments.initialAIQuestionResponse,
                        patient: {
                            id: users.id,
                            name: users.name,
                            age: users.age,
                            gender: users.gender,
                            phone: users.phone,
                            chronicDiseases: users.chronicDiseases
                        }
                    })
                    .from(appointments)
                    .innerJoin(users, eq(appointments.patientId, users.userId))
                    .where(eq(appointments.id, parseInt(appointmentId)));
                if (!responseArray || responseArray.length === 0) throw new Error('Failed to fetch appointment');
                const response = responseArray[0];
                setAppointment({
                    id: response.id,
                    date: response.created_at,
                    reason: response.reason,
                    patient: {
                        id: response.patient.id,
                        name: response.patient.name,
                        age: response.patient.age,
                        gender: response.patient.gender,
                        phone: response.patient.phone,
                        chronicDiseases: response.patient.chronicDiseases
                    }
                });

                const parsedDiagnosisDict: DiagnosisDict = {};
                Object.entries(response["aiResponse"] || {}).forEach(([diagnosis, detailsString]) => {
                    try {
                        const details = detailsString as DiagnosisDetails;
                        parsedDiagnosisDict[diagnosis] = details;
                    } catch (e) {
                        console.error(`Error parsing diagnosis details for ${diagnosis}:`, e);
                    }
                });
                setDiagnosisDict(parsedDiagnosisDict);

                const diagnoses = Object.keys(parsedDiagnosisDict);
                if (diagnoses.length > 0) {
                    setAiSuggestions({
                        diagnoses,
                        tests: parsedDiagnosisDict[diagnoses[0]].tests || [],
                        medications: (parsedDiagnosisDict[diagnoses[0]].medicines || []).map(med => ({
                            name: med.medicine_name,
                            brand: med.brand_name || '',
                            duration: `${med.duration_days} days`,
                            frequency: med.frequency,
                            timing: med.with_food ? 'With food' : 'Without food'
                        }))
                    });
                }

            } catch (error) {
                console.error('Error:', error);
            } finally {
                // setLoading(false);
            }
        };

        fetchAppointment(appointmentId);
    }, [appointmentId, session]);

    if (!appointment) {
        return (
            <div className="min-h-screen bg-gray-50">
                <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
                    <div className="text-center py-4 text-blue-500">
                        Loading appointment details...
                    </div>
                </div>
            </div>
        );
    }

    const handleDiagnosisSelect = (index: number) => {
        setSelectedDiagnosis(index);
        const selectedDiagnosis = aiSuggestions.diagnoses[index];
        const diagnosisDetails = diagnosisDict[selectedDiagnosis];

        if (diagnosisDetails) {
            setAiSuggestions(prev => ({
                ...prev,
                tests: diagnosisDetails.tests || [],
                medications: (diagnosisDetails.medicines || []).map(med => ({
                    name: med.medicine_name,
                    brand: med.brand_name || '',
                    duration: `${med.duration_days} days`,
                    frequency: med.frequency,
                    timing: med.with_food ? 'With food' : 'Without food'
                }))
            }));
        }
    };

    const generatePrescription = () => {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.width;

        // Header
        doc.setFontSize(20);
        doc.text('Medical Prescription', pageWidth / 2, 20, { align: 'center' });

        // Patient Information
        doc.setFontSize(12);
        doc.text(`Patient: ${appointment?.patient.name}`, 20, 40);
        doc.text(`Age: ${appointment?.patient.age}`, 20, 48);
        doc.text(`Gender: ${appointment?.patient.gender}`, 20, 56);
        doc.text(`Date: ${new Date(appointment?.date || '').toLocaleDateString()}`, 20, 64);

        // Reason for Visit
        doc.setFontSize(14);
        doc.text('Reason for Visit:', 20, 80);
        doc.setFontSize(12);
        doc.text(appointment?.reason || '', 20, 88);

        // Selected Diagnosis
        doc.setFontSize(14);
        doc.text('Diagnosis:', 20, 104);
        doc.setFontSize(12);
        doc.text(aiSuggestions.diagnoses[selectedDiagnosis] || '', 20, 112);

        let yPos = 128;

        // Tests (only if includeTestsInPrescription is true)
        if (includeTestsInPrescription && aiSuggestions.tests.length > 0) {
            doc.setFontSize(14);
            doc.text('Recommended Tests:', 20, yPos);
            doc.setFontSize(12);
            autoTable(doc, {
                startY: yPos + 4,
                head: [['Test Name']],
                body: aiSuggestions.tests.map(test => [test]),
                theme: 'grid',
                margin: { left: 20 },
                tableWidth: 170
            });
            yPos = (doc as any).lastAutoTable.finalY + 16;
        }

        // Medications
        if (aiSuggestions.medications.length > 0) {
            doc.setFontSize(14);
            doc.text('Prescribed Medications:', 20, yPos);
            doc.setFontSize(12);
            autoTable(doc, {
                startY: yPos + 4,
                head: [['Medication', 'Brand', 'Duration', 'Frequency', 'Timing']],
                body: aiSuggestions.medications.map(med => [
                    med.name,
                    med.brand || 'Generic',
                    med.duration,
                    med.frequency,
                    med.timing
                ]),
                theme: 'grid',
                margin: { left: 20 },
                tableWidth: 170
            });
            yPos = (doc as any).lastAutoTable.finalY + 16;
        }

        // Vitals (if added)
        if (Object.values(vitals).some(v => v)) {
            doc.setFontSize(14);
            doc.text('Vitals:', 20, yPos);
            doc.setFontSize(12);
            const vitalEntries = Object.entries(vitals).filter(([_, value]) => value);
            autoTable(doc, {
                startY: yPos + 4,
                head: [['Measurement', 'Value']],
                body: vitalEntries.map(([key, value]) => [
                    key.replace(/([A-Z])/g, ' $1').charAt(0).toUpperCase() +
                    key.replace(/([A-Z])/g, ' $1').slice(1),
                    value
                ]),
                theme: 'grid',
                margin: { left: 20 },
                tableWidth: 170
            });
            yPos = (doc as any).lastAutoTable.finalY + 16;
        }

        // Follow-up and Referral (if added)
        if (followUpDate || referral) {
            doc.setFontSize(14);
            doc.text('Follow-up & Referral:', 20, yPos);
            doc.setFontSize(12);
            yPos += 8;
            if (followUpDate) {
                doc.text(`Follow-up Date: ${followUpDate}`, 20, yPos);
                yPos += 8;
            }
            if (referral) {
                doc.text(`Referral: ${referral}`, 20, yPos);
                yPos += 8;
            }
            yPos += 8;
        }

        // Additional Information (if added)
        if (additionalInfo) {
            doc.setFontSize(14);
            doc.text('Additional Information:', 20, yPos);
            doc.setFontSize(12);
            const splitText = doc.splitTextToSize(additionalInfo, pageWidth - 40);
            doc.text(splitText, 20, yPos + 8);
        }

        // Doctor's Information
        doc.setFontSize(12);
        doc.text(`Dr. ${user?.fullName || ''}`, pageWidth - 20, doc.internal.pageSize.height - 20, { align: 'right' });

        // Save the PDF
        doc.save(`prescription_${appointment?.patient.name}_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const generateTestRequisition = () => {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.width;

        // Header
        doc.setFontSize(20);
        doc.text('Test Requisition Form', pageWidth / 2, 20, { align: 'center' });

        // Patient Information
        doc.setFontSize(12);
        doc.text(`Patient: ${appointment?.patient.name}`, 20, 40);
        doc.text(`Age: ${appointment?.patient.age}`, 20, 48);
        doc.text(`Gender: ${appointment?.patient.gender}`, 20, 56);
        doc.text(`Date: ${new Date(appointment?.date || '').toLocaleDateString()}`, 20, 64);

        // Reason for Visit
        doc.setFontSize(14);
        doc.text('Clinical Notes:', 20, 80);
        doc.setFontSize(12);
        doc.text(appointment?.reason || '', 20, 88);

        // Selected Diagnosis
        doc.text(`Provisional Diagnosis: ${aiSuggestions.diagnoses[selectedDiagnosis] || ''}`, 20, 96);

        let yPos = 112;

        // Tests
        if (aiSuggestions.tests.length > 0) {
            doc.setFontSize(14);
            doc.text('Required Tests:', 20, yPos);
            doc.setFontSize(12);
            autoTable(doc, {
                startY: yPos + 4,
                head: [['Test Name', 'Notes']],
                body: aiSuggestions.tests.map(test => [test, '']), // Empty column for lab notes
                theme: 'grid',
                margin: { left: 20 },
                tableWidth: 170,
                columnStyles: {
                    0: { cellWidth: 100 },
                    1: { cellWidth: 70 }
                }
            });
            yPos = (doc as any).lastAutoTable.finalY + 16;
        }

        // Add a note section
        doc.setFontSize(10);
        doc.text('Note: Please return the results to the ordering physician', 20, yPos);

        // Doctor's Information
        doc.setFontSize(12);
        doc.text(`Dr. ${user?.fullName || ''}`, pageWidth - 20, doc.internal.pageSize.height - 30, { align: 'right' });
        doc.text('Signature: _________________', pageWidth - 20, doc.internal.pageSize.height - 20, { align: 'right' });

        // Save the PDF
        doc.save(`test_requisition_${appointment?.patient.name}_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const sendPrescriptionToWhatsapp = async () => {
        try {
            // Generate the PDF
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.width;

            // Header
            doc.setFontSize(20);
            doc.text('Medical Prescription', pageWidth / 2, 20, { align: 'center' });

            // Patient Information
            doc.setFontSize(12);
            doc.text(`Patient: ${appointment?.patient.name}`, 20, 40);
            doc.text(`Age: ${appointment?.patient.age}`, 20, 48);
            doc.text(`Gender: ${appointment?.patient.gender}`, 20, 56);
            doc.text(`Date: ${new Date(appointment?.date || '').toLocaleDateString()}`, 20, 64);

            // Reason for Visit
            doc.setFontSize(14);
            doc.text('Reason for Visit:', 20, 80);
            doc.setFontSize(12);
            doc.text(appointment?.reason || '', 20, 88);

            // Selected Diagnosis
            doc.setFontSize(14);
            doc.text('Diagnosis:', 20, 104);
            doc.setFontSize(12);
            doc.text(aiSuggestions.diagnoses[selectedDiagnosis] || '', 20, 112);

            let yPos = 128;

            // Tests (only if includeTestsInPrescription is true)
            if (includeTestsInPrescription && aiSuggestions.tests.length > 0) {
                doc.setFontSize(14);
                doc.text('Recommended Tests:', 20, yPos);
                doc.setFontSize(12);
                autoTable(doc, {
                    startY: yPos + 4,
                    head: [['Test Name']],
                    body: aiSuggestions.tests.map(test => [test]),
                    theme: 'grid',
                    margin: { left: 20 },
                    tableWidth: 170
                });
                yPos = (doc as any).lastAutoTable.finalY + 16;
            }

            // Medications
            if (aiSuggestions.medications.length > 0) {
                doc.setFontSize(14);
                doc.text('Prescribed Medications:', 20, yPos);
                doc.setFontSize(12);
                autoTable(doc, {
                    startY: yPos + 4,
                    head: [['Medication', 'Brand', 'Duration', 'Frequency', 'Timing']],
                    body: aiSuggestions.medications.map(med => [
                        med.name,
                        med.brand || 'Generic',
                        med.duration,
                        med.frequency,
                        med.timing
                    ]),
                    theme: 'grid',
                    margin: { left: 20 },
                    tableWidth: 170
                });
                yPos = (doc as any).lastAutoTable.finalY + 16;
            }

            // Vitals (if added)
            if (Object.values(vitals).some(v => v)) {
                doc.setFontSize(14);
                doc.text('Vitals:', 20, yPos);
                doc.setFontSize(12);
                const vitalEntries = Object.entries(vitals).filter(([_, value]) => value);
                autoTable(doc, {
                    startY: yPos + 4,
                    head: [['Measurement', 'Value']],
                    body: vitalEntries.map(([key, value]) => [
                        key.replace(/([A-Z])/g, ' $1').charAt(0).toUpperCase() +
                        key.replace(/([A-Z])/g, ' $1').slice(1),
                        value
                    ]),
                    theme: 'grid',
                    margin: { left: 20 },
                    tableWidth: 170
                });
                yPos = (doc as any).lastAutoTable.finalY + 16;
            }

            // Doctor's Information
            doc.setFontSize(12);
            doc.text(`Dr. ${user?.fullName || ''}`, pageWidth - 20, doc.internal.pageSize.height - 20, { align: 'right' });

            // Get the PDF as base64 data
            const pdfData = doc.output('datauristring');

            // Check if patient has a phone number
            if (!appointment?.patient.phone) {
                alert("Patient phone number is missing. Cannot send to WhatsApp.");
                return;
            }

            // Send the PDF to the API endpoint
            const response = await fetch('/api/send-message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    phoneNumber: appointment?.patient.phone,
                    pdfData: pdfData,
                    patientName: appointment?.patient.name,
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to send prescription to WhatsApp');
            }

            const data = await response.json();
            alert('Prescription sent to WhatsApp successfully!');
            console.log('WhatsApp response:', data);

        } catch (error) {
            console.error('Error sending prescription to WhatsApp:', error);
            alert(`Failed to send to WhatsApp: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    };

    const completeConsultation = async () => {
        try {
            setIsCompleting(true);
            const authToken = await session?.getToken();
            if (!authToken) {
                alert("Authentication token not available");
                setIsCompleting(false);
                return;
            }

            // Update the appointment status to "completed" in the database
            await db
                .$withAuth(authToken)
                .update(appointments)
                .set({
                    status: "completed",
                    updated_at: new Date()
                })
                .where(eq(appointments.id, parseInt(appointmentId)));

            alert("Consultation has been marked as completed!");
            // Redirect to doctor dashboard
            router.push('/doctor-dashboard');
        } catch (error) {
            console.error('Error completing consultation:', error);
            alert('Failed to complete consultation. Please try again.');
            setIsCompleting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
                {/* Header */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6 hover:shadow-md transition-all">
                    <div className="flex justify-between items-center">
                        <div className="flex items-center space-x-4">
                            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
                                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-gray-900">
                                    {appointment.patient.name}
                                </h1>
                                <p className="text-gray-500">Patient ID: {appointment.patient.id}</p>
                            </div>
                        </div>
                        <button
                            onClick={() => router.push(`/consultation/${appointmentId}/prescription`)}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span>Create Prescription</span>
                        </button>
                    </div>
                </div>

                {/* Top Section - Visit Details and Diagnosis */}
                <div className="grid grid-cols-2 gap-6 mb-6">
                    {/* Visit Details */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
                        <div className="flex items-center space-x-3 mb-4">
                            <div className="p-2 bg-purple-50 rounded-lg">
                                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <h2 className="text-xl font-semibold text-gray-900">Visit Details</h2>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Reason for Visit</label>
                                <p className="text-gray-900">{appointment.reason}</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Symptoms</label>
                                <p className="text-gray-900">{appointment.aiQuestions && appointment.aiQuestions.length > 0 ? appointment.aiQuestions[0].question : 'None reported'}</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Additional Notes</label>
                                <p className="text-gray-900">{appointment.aiQuestions && appointment.aiQuestions.length > 0 ? appointment.aiQuestions[0].answer : 'No additional notes'}</p>
                            </div>
                        </div>
                    </div>

                    {/* Possible Diagnoses */}
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center space-x-3">
                                <div className="p-2 bg-green-50 rounded-lg">
                                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                </div>
                                <h2 className="text-xl font-semibold text-gray-900">Possible Diagnoses</h2>
                            </div>
                            <button
                                onClick={() => setIsAddingDiagnosis(true)}
                                className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-1"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Add Custom</span>
                            </button>
                        </div>
                        <div className="space-y-3">
                            {isAddingDiagnosis && (
                                <div className="flex items-center space-x-2 mb-3">
                                    <input
                                        type="text"
                                        value={newDiagnosis}
                                        onChange={(e) => setNewDiagnosis(e.target.value)}
                                        placeholder="Enter diagnosis"
                                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                                    />
                                    <button
                                        onClick={() => {
                                            if (newDiagnosis.trim()) {
                                                const updatedDiagnoses = [...aiSuggestions.diagnoses];
                                                if (updatedDiagnoses.length >= 3) {
                                                    updatedDiagnoses[2] = newDiagnosis.trim();
                                                } else {
                                                    updatedDiagnoses.push(newDiagnosis.trim());
                                                }
                                                setAiSuggestions({
                                                    ...aiSuggestions,
                                                    diagnoses: updatedDiagnoses
                                                });
                                                setNewDiagnosis('');
                                                setIsAddingDiagnosis(false);
                                            }
                                        }}
                                        className="px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                                    >
                                        Add
                                    </button>
                                    <button
                                        onClick={() => {
                                            setNewDiagnosis('');
                                            setIsAddingDiagnosis(false);
                                        }}
                                        className="px-3 py-2 text-gray-600 hover:text-gray-800"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                            <div className="space-y-2">
                                {aiSuggestions.diagnoses.map((diagnosis, index) => (
                                    <div
                                        key={index}
                                        onClick={() => handleDiagnosisSelect(index)}
                                        className={`p-4 rounded-xl flex items-center cursor-pointer transition-all ${selectedDiagnosis === index
                                            ? 'bg-green-100 border-2 border-green-500'
                                            : 'bg-green-50 hover:bg-green-100'
                                            }`}
                                    >
                                        <div className="mr-3">
                                            <div className={`w-4 h-4 rounded-full border-2 ${selectedDiagnosis === index
                                                ? 'border-green-500 bg-green-500'
                                                : 'border-green-400'
                                                }`}>
                                                {selectedDiagnosis === index && (
                                                    <div className="w-2 h-2 mx-auto mt-0.5 bg-white rounded-full" />
                                                )}
                                            </div>
                                        </div>
                                        <span className="flex-1 text-green-900">{diagnosis}</span>
                                        {selectedDiagnosis === index && (
                                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-12 gap-6">
                    {/* Tests */}
                    <div className="col-span-4 bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center space-x-3">
                                <div className="p-2 bg-blue-50 rounded-lg">
                                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                                    </svg>
                                </div>
                                <h2 className="text-xl font-semibold text-gray-900">Tests</h2>
                            </div>
                            <button
                                onClick={() => setIsAddingTest(true)}
                                className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-1"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Add Custom</span>
                            </button>
                        </div>
                        <div className="space-y-3">
                            {isAddingTest && (
                                <div className="flex items-center space-x-2 mb-3">
                                    <input
                                        type="text"
                                        value={newTest}
                                        onChange={(e) => setNewTest(e.target.value)}
                                        placeholder="Enter test name"
                                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <button
                                        onClick={() => {
                                            if (newTest.trim()) {
                                                setAiSuggestions({
                                                    ...aiSuggestions,
                                                    tests: [...aiSuggestions.tests, newTest.trim()]
                                                });
                                                setNewTest('');
                                                setIsAddingTest(false);
                                            }
                                        }}
                                        className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                                    >
                                        Add
                                    </button>
                                    <button
                                        onClick={() => {
                                            setNewTest('');
                                            setIsAddingTest(false);
                                        }}
                                        className="px-3 py-2 text-gray-600 hover:text-gray-800"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            )}
                            {aiSuggestions.tests.map((test, index) => (
                                <div
                                    key={index}
                                    onClick={() => setEditingTest(index)}
                                    className="p-3 bg-blue-50 text-blue-900 rounded-xl flex items-center cursor-pointer hover:bg-blue-100 transition-colors"
                                >
                                    <svg className="w-5 h-5 mr-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                                    </svg>
                                    {editingTest === index ? (
                                        <div className="flex-1 flex items-center space-x-2">
                                            <input
                                                type="text"
                                                value={test}
                                                onChange={(e) => {
                                                    const updatedTests = [...aiSuggestions.tests];
                                                    updatedTests[index] = e.target.value;
                                                    setAiSuggestions({
                                                        ...aiSuggestions,
                                                        tests: updatedTests
                                                    });
                                                }}
                                                className="flex-1 px-2 py-1 bg-white border border-blue-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                autoFocus
                                                onBlur={() => setEditingTest(null)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        setEditingTest(null);
                                                    }
                                                }}
                                            />
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    const updatedTests = [...aiSuggestions.tests];
                                                    updatedTests.splice(index, 1);
                                                    setAiSuggestions({
                                                        ...aiSuggestions,
                                                        tests: updatedTests
                                                    });
                                                    setEditingTest(null);
                                                }}
                                                className="p-1 text-red-600 hover:text-red-800 transition-colors"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex-1 flex items-center justify-between">
                                            <span className="font-medium">{test}</span>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    const updatedTests = [...aiSuggestions.tests];
                                                    updatedTests.splice(index, 1);
                                                    setAiSuggestions({
                                                        ...aiSuggestions,
                                                        tests: updatedTests
                                                    });
                                                }}
                                                className="p-1 text-blue-600 hover:text-blue-800 transition-colors"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Medications */}
                    <div className="col-span-8 bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-all">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center space-x-3">
                                <div className="p-2 bg-red-50 rounded-lg">
                                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                                    </svg>
                                </div>
                                <h2 className="text-xl font-semibold text-gray-900">Medications</h2>
                            </div>
                            <button
                                onClick={() => {
                                    const newMedications = [...aiSuggestions.medications];
                                    newMedications.push({
                                        name: '',
                                        brand: '',
                                        duration: '',
                                        frequency: '',
                                        timing: ''
                                    });
                                    setAiSuggestions({
                                        ...aiSuggestions,
                                        medications: newMedications
                                    });
                                    setEditingMedication(newMedications.length - 1);
                                }}
                                className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-1"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Add Custom</span>
                            </button>
                        </div>
                        <div className="space-y-4">
                            {aiSuggestions.medications.map((medication, index) => (
                                <div
                                    key={index}
                                    onClick={() => {
                                        if (editingMedication === null) {
                                            setOriginalMedication({ ...medication });
                                            setEditingMedication(index);
                                        }
                                    }}
                                    className={`p-4 rounded-xl cursor-pointer hover:bg-red-100 transition-colors ${editingMedication === index ? 'bg-red-50 border-2 border-red-500' : 'bg-red-50'
                                        }`}
                                >
                                    {editingMedication === index ? (
                                        <div className="space-y-3">
                                            <input
                                                type="text"
                                                value={medication.name}
                                                onChange={(e) => {
                                                    const updatedMedications = [...aiSuggestions.medications];
                                                    updatedMedications[index] = {
                                                        ...medication,
                                                        name: e.target.value
                                                    };
                                                    setAiSuggestions({
                                                        ...aiSuggestions,
                                                        medications: updatedMedications
                                                    });
                                                }}
                                                placeholder="Medication name"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                            />
                                            <input
                                                type="text"
                                                value={medication.brand}
                                                onChange={(e) => {
                                                    const updatedMedications = [...aiSuggestions.medications];
                                                    updatedMedications[index] = {
                                                        ...medication,
                                                        brand: e.target.value
                                                    };
                                                    setAiSuggestions({
                                                        ...aiSuggestions,
                                                        medications: updatedMedications
                                                    });
                                                }}
                                                placeholder="Brand name (optional)"
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                            />
                                            <div className="grid grid-cols-3 gap-3">
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        value={medication.duration}
                                                        onChange={(e) => {
                                                            const updatedMedications = [...aiSuggestions.medications];
                                                            updatedMedications[index] = {
                                                                ...medication,
                                                                duration: e.target.value
                                                            };
                                                            setAiSuggestions({
                                                                ...aiSuggestions,
                                                                medications: updatedMedications
                                                            });
                                                        }}
                                                        onClick={(e) => {
                                                            // Close all other dropdowns first
                                                            document.querySelectorAll('.dropdown-content').forEach(el => {
                                                                if (el !== e.currentTarget.nextElementSibling) {
                                                                    el.classList.add('hidden');
                                                                }
                                                            });
                                                            // Toggle current dropdown
                                                            e.currentTarget.nextElementSibling?.classList.toggle('hidden');
                                                            e.stopPropagation();
                                                        }}
                                                        placeholder="Duration"
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                                    />
                                                    <div className="dropdown-content hidden absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                                        {DURATION_OPTIONS.map((option) => (
                                                            <div
                                                                key={option}
                                                                className="px-3 py-2 hover:bg-red-50 cursor-pointer text-sm"
                                                                onClick={(e) => {
                                                                    const updatedMedications = [...aiSuggestions.medications];
                                                                    updatedMedications[index] = {
                                                                        ...medication,
                                                                        duration: option
                                                                    };
                                                                    setAiSuggestions({
                                                                        ...aiSuggestions,
                                                                        medications: updatedMedications
                                                                    });
                                                                    e.currentTarget.parentElement?.classList.add('hidden');
                                                                }}
                                                            >
                                                                {option}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        value={medication.frequency}
                                                        onChange={(e) => {
                                                            const updatedMedications = [...aiSuggestions.medications];
                                                            updatedMedications[index] = {
                                                                ...medication,
                                                                frequency: e.target.value
                                                            };
                                                            setAiSuggestions({
                                                                ...aiSuggestions,
                                                                medications: updatedMedications
                                                            });
                                                        }}
                                                        onClick={(e) => {
                                                            // Close all other dropdowns first
                                                            document.querySelectorAll('.dropdown-content').forEach(el => {
                                                                if (el !== e.currentTarget.nextElementSibling) {
                                                                    el.classList.add('hidden');
                                                                }
                                                            });
                                                            // Toggle current dropdown
                                                            e.currentTarget.nextElementSibling?.classList.toggle('hidden');
                                                            e.stopPropagation();
                                                        }}
                                                        placeholder="Frequency"
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                                    />
                                                    <div className="dropdown-content hidden absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                                        {FREQUENCY_OPTIONS.map((option) => (
                                                            <div
                                                                key={option}
                                                                className="px-3 py-2 hover:bg-red-50 cursor-pointer text-sm"
                                                                onClick={(e) => {
                                                                    const updatedMedications = [...aiSuggestions.medications];
                                                                    updatedMedications[index] = {
                                                                        ...medication,
                                                                        frequency: option
                                                                    };
                                                                    setAiSuggestions({
                                                                        ...aiSuggestions,
                                                                        medications: updatedMedications
                                                                    });
                                                                    e.currentTarget.parentElement?.classList.add('hidden');
                                                                }}
                                                            >
                                                                {option}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        value={medication.timing}
                                                        onChange={(e) => {
                                                            const updatedMedications = [...aiSuggestions.medications];
                                                            updatedMedications[index] = {
                                                                ...medication,
                                                                timing: e.target.value
                                                            };
                                                            setAiSuggestions({
                                                                ...aiSuggestions,
                                                                medications: updatedMedications
                                                            });
                                                        }}
                                                        onClick={(e) => {
                                                            // Close all other dropdowns first
                                                            document.querySelectorAll('.dropdown-content').forEach(el => {
                                                                if (el !== e.currentTarget.nextElementSibling) {
                                                                    el.classList.add('hidden');
                                                                }
                                                            });
                                                            // Toggle current dropdown
                                                            e.currentTarget.nextElementSibling?.classList.toggle('hidden');
                                                            e.stopPropagation();
                                                        }}
                                                        placeholder="Timing"
                                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                                    />
                                                    <div className="dropdown-content hidden absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                                                        {TIMING_OPTIONS.map((option) => (
                                                            <div
                                                                key={option}
                                                                className="px-3 py-2 hover:bg-red-50 cursor-pointer text-sm"
                                                                onClick={(e) => {
                                                                    const updatedMedications = [...aiSuggestions.medications];
                                                                    updatedMedications[index] = {
                                                                        ...medication,
                                                                        timing: option
                                                                    };
                                                                    setAiSuggestions({
                                                                        ...aiSuggestions,
                                                                        medications: updatedMedications
                                                                    });
                                                                    e.currentTarget.parentElement?.classList.add('hidden');
                                                                }}
                                                            >
                                                                {option}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex justify-end space-x-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        const updatedMedications = [...aiSuggestions.medications];
                                                        updatedMedications.splice(index, 1);
                                                        setAiSuggestions({
                                                            ...aiSuggestions,
                                                            medications: updatedMedications
                                                        });
                                                        setEditingMedication(null);
                                                        setOriginalMedication(null);
                                                    }}
                                                    className="px-3 py-2 text-sm text-red-600 hover:text-red-800"
                                                >
                                                    Delete
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (originalMedication) {
                                                            const updatedMedications = [...aiSuggestions.medications];
                                                            updatedMedications[index] = { ...originalMedication };
                                                            setAiSuggestions({
                                                                ...aiSuggestions,
                                                                medications: updatedMedications
                                                            });
                                                        }
                                                        setEditingMedication(null);
                                                        setOriginalMedication(null);
                                                    }}
                                                    className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800"
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingMedication(null);
                                                        setOriginalMedication(null);
                                                    }}
                                                    className="px-3 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
                                                >
                                                    Save
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            <span className="font-medium text-red-900">{medication.name}</span>
                                            {medication.brand && (
                                                <span className="ml-2 text-sm text-red-700">({medication.brand})</span>
                                            )}
                                            <div className="grid grid-cols-3 gap-2 text-sm text-red-800">
                                                <div>
                                                    <span className="font-medium">Duration:</span> {medication.duration}
                                                </div>
                                                <div>
                                                    <span className="font-medium">Frequency:</span> {medication.frequency}
                                                </div>
                                                <div>
                                                    <span className="font-medium">Timing:</span> {medication.timing}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Vitals, Follow-up, and Additional Info Section */}
                <div className="grid grid-cols-2 gap-6">
                    {/* Vitals Section */}
                    <div className="bg-white rounded-lg shadow-sm mt-6 overflow-hidden">
                        <div
                            className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => setIsVitalsOpen(!isVitalsOpen)}
                        >
                            <h3 className="text-lg font-semibold text-gray-800">Vitals</h3>
                            <svg
                                className={`w-5 h-5 text-gray-500 transition-transform ${isVitalsOpen ? 'transform rotate-180' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                        {isVitalsOpen && (
                            <div className="p-6">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Blood Pressure</label>
                                        <input
                                            type="text"
                                            value={vitals.bloodPressure}
                                            onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
                                            placeholder="120/80 mmHg"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Temperature</label>
                                        <input
                                            type="text"
                                            value={vitals.temperature}
                                            onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })}
                                            placeholder="98.6 °F"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Heart Rate</label>
                                        <input
                                            type="text"
                                            value={vitals.heartRate}
                                            onChange={(e) => setVitals({ ...vitals, heartRate: e.target.value })}
                                            placeholder="72 bpm"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Respiratory Rate</label>
                                        <input
                                            type="text"
                                            value={vitals.respiratoryRate}
                                            onChange={(e) => setVitals({ ...vitals, respiratoryRate: e.target.value })}
                                            placeholder="16 breaths/min"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">O2 Saturation</label>
                                        <input
                                            type="text"
                                            value={vitals.oxygenSaturation}
                                            onChange={(e) => setVitals({ ...vitals, oxygenSaturation: e.target.value })}
                                            placeholder="98%"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Weight</label>
                                        <input
                                            type="text"
                                            value={vitals.weight}
                                            onChange={(e) => setVitals({ ...vitals, weight: e.target.value })}
                                            placeholder="70 kg"
                                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Follow-up & Referral Section */}
                    <div className="bg-white rounded-lg shadow-sm mt-6 overflow-hidden">
                        <div
                            className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => setIsFollowUpOpen(!isFollowUpOpen)}
                        >
                            <h3 className="text-lg font-semibold text-gray-800">Follow-up & Referral</h3>
                            <svg
                                className={`w-5 h-5 text-gray-500 transition-transform ${isFollowUpOpen ? 'transform rotate-180' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                        {isFollowUpOpen && (
                            <div className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Follow-up Date</label>
                                    <input
                                        type="date"
                                        value={followUpDate}
                                        onChange={(e) => setFollowUpDate(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Refer to Specialist</label>
                                    <input
                                        type="text"
                                        value={referral}
                                        onChange={(e) => setReferral(e.target.value)}
                                        placeholder="Enter specialist or department"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Additional Information Section */}
                    <div className="bg-white rounded-lg shadow-sm mt-6 overflow-hidden">
                        <div
                            className="p-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => setIsAdditionalInfoOpen(!isAdditionalInfoOpen)}
                        >
                            <h3 className="text-lg font-semibold text-gray-800">Additional Information</h3>
                            <svg
                                className={`w-5 h-5 text-gray-500 transition-transform ${isAdditionalInfoOpen ? 'transform rotate-180' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                        {isAdditionalInfoOpen && (
                            <div className="p-6">
                                <textarea
                                    value={additionalInfo}
                                    onChange={(e) => setAdditionalInfo(e.target.value)}
                                    placeholder="Enter any additional notes or observations"
                                    rows={4}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none"
                                />
                            </div>
                        )}
                    </div>

                    {/* Generate Buttons */}
                    <div className="mt-8 border-t border-gray-100 pt-6">
                        <div className="flex flex-col space-y-4">
                            {/* Document Options */}
                            <div className="flex items-center justify-between px-4 py-3 bg-gray-50 rounded-lg">
                                <div className="flex items-center space-x-3">
                                    <svg
                                        className="w-5 h-5 text-gray-600"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                                        />
                                    </svg>
                                    <span className="font-medium text-gray-700">Document Options</span>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        id="includeTests"
                                        checked={includeTestsInPrescription}
                                        onChange={(e) => setIncludeTestsInPrescription(e.target.checked)}
                                        className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500 transition-colors duration-150 ease-in-out"
                                    />
                                    <label htmlFor="includeTests" className="text-sm text-gray-600 font-medium">
                                        Include tests in prescription
                                    </label>
                                </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center justify-end space-x-3">
                                {/* WhatsApp Button */}
                                <button
                                    onClick={sendPrescriptionToWhatsapp}
                                    className="group relative px-6 py-2.5 bg-white border border-green-600 text-green-600 rounded-lg hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-all duration-150 ease-in-out flex items-center space-x-2 shadow-sm"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" viewBox="0 0 60 60">
                                        <path fill="#fff" d="M4.9,43.3l2.7-9.8C5.9,30.6,5,27.3,5,24C5,13.5,13.5,5,24,5c5.1,0,9.8,2,13.4,5.6	C41,14.2,43,18.9,43,24c0,10.5-8.5,19-19,19c0,0,0,0,0,0h0c-3.2,0-6.3-0.8-9.1-2.3L4.9,43.3z"></path><path fill="#fff" d="M4.9,43.8c-0.1,0-0.3-0.1-0.4-0.1c-0.1-0.1-0.2-0.3-0.1-0.5L7,33.5c-1.6-2.9-2.5-6.2-2.5-9.6	C4.5,13.2,13.3,4.5,24,4.5c5.2,0,10.1,2,13.8,5.7c3.7,3.7,5.7,8.6,5.7,13.8c0,10.7-8.7,19.5-19.5,19.5c-3.2,0-6.3-0.8-9.1-2.3	L5,43.8C5,43.8,4.9,43.8,4.9,43.8z"></path><path fill="#cfd8dc" d="M24,5c5.1,0,9.8,2,13.4,5.6C41,14.2,43,18.9,43,24c0,10.5-8.5,19-19,19h0c-3.2,0-6.3-0.8-9.1-2.3	L4.9,43.3l2.7-9.8C5.9,30.6,5,27.3,5,24C5,13.5,13.5,5,24,5 M24,43L24,43L24,43 M24,43L24,43L24,43 M24,4L24,4C13,4,4,13,4,24	c0,3.4,0.8,6.7,2.5,9.6L3.9,43c-0.1,0.3,0,0.7,0.3,1c0.2,0.2,0.4,0.3,0.7,0.3c0.1,0,0.2,0,0.3,0l9.7-2.5c2.8,1.5,6,2.2,9.2,2.2	c11,0,20-9,20-20c0-5.3-2.1-10.4-5.8-14.1C34.4,6.1,29.4,4,24,4L24,4z"></path><path fill="#40c351" d="M35.2,12.8c-3-3-6.9-4.6-11.2-4.6C15.3,8.2,8.2,15.3,8.2,24c0,3,0.8,5.9,2.4,8.4L11,33l-1.6,5.8	l6-1.6l0.6,0.3c2.4,1.4,5.2,2.2,8,2.2h0c8.7,0,15.8-7.1,15.8-15.8C39.8,19.8,38.2,15.8,35.2,12.8z"></path><path fill="#fff" fillRule="evenodd" d="M19.3,16c-0.4-0.8-0.7-0.8-1.1-0.8c-0.3,0-0.6,0-0.9,0	s-0.8,0.1-1.3,0.6c-0.4,0.5-1.7,1.6-1.7,4s1.7,4.6,1.9,4.9s3.3,5.3,8.1,7.2c4,1.6,4.8,1.3,5.7,1.2c0.9-0.1,2.8-1.1,3.2-2.3	c0.4-1.1,0.4-2.1,0.3-2.3c-0.1-0.2-0.4-0.3-0.9-0.6s-2.8-1.4-3.2-1.5c-0.4-0.2-0.8-0.2-1.1,0.2c-0.3,0.5-1.2,1.5-1.5,1.9	c-0.3,0.3-0.6,0.4-1,0.1c-0.5-0.2-2-0.7-3.8-2.4c-1.4-1.3-2.4-2.8-2.6-3.3c-0.3-0.5,0-0.7,0.2-1c0.2-0.2,0.5-0.6,0.7-0.8	c0.2-0.3,0.3-0.5,0.5-0.8c0.2-0.3,0.1-0.6,0-0.8C20.6,19.3,19.7,17,19.3,16z" clipRule="evenodd"></path>
                                    </svg>
                                    <span className="font-medium">Send to WhatsApp</span>
                                    {/* Tooltip */}
                                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap pointer-events-none">
                                        Send prescription via WhatsApp
                                    </div>
                                </button>

                                {/* Test Requisition Button */}
                                <button
                                    onClick={generateTestRequisition}
                                    className="group relative px-6 py-2.5 bg-white border border-red-600 text-red-600 rounded-lg hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-150 ease-in-out flex items-center space-x-2 shadow-sm"
                                >
                                    <svg
                                        className="w-5 h-5 transform group-hover:scale-105 transition-transform duration-150"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                                        />
                                    </svg>
                                    <span className="font-medium">Test Requisition</span>
                                    {/* Tooltip */}
                                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap pointer-events-none">
                                        Generate test requisition form
                                    </div>
                                </button>

                                {/* Prescription Button */}
                                <button
                                    onClick={generatePrescription}
                                    className="group relative px-6 py-2.5 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all duration-150 ease-in-out flex items-center space-x-2 shadow-sm"
                                >
                                    <svg
                                        className="w-5 h-5 transform group-hover:scale-105 transition-transform duration-150"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                        />
                                    </svg>
                                    <span className="font-medium">Generate Prescription</span>
                                    {/* Tooltip */}
                                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap pointer-events-none">
                                        {includeTestsInPrescription ? 'Generate prescription with tests' : 'Generate prescription without tests'}
                                    </div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Complete Consultation Button - Added to bottom of the page */}
                <div className="mt-10 border-t border-gray-100 pt-6 flex justify-center">
                    <button
                        onClick={completeConsultation}
                        disabled={isCompleting}
                        className={`px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-all duration-150 ease-in-out flex items-center space-x-2 shadow-sm ${isCompleting ? 'opacity-75 cursor-not-allowed' : ''}`}
                    >
                        {isCompleting ? (
                            <>
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                                <span className="font-medium">Processing...</span>
                            </>
                        ) : (
                            <>
                                <svg
                                    className="w-5 h-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M5 13l4 4L19 7"
                                    />
                                </svg>
                                <span className="font-medium">Complete Consultation</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
