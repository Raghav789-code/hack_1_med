import { NextResponse } from 'next/server';
import { generateGeminiQuestions } from '@/app/helpers/gemini';

export async function POST(req: Request) {
    const responseBody = await req.json();
    const patientReason = responseBody.patientReason;

    try {
        const questions = await generateGeminiQuestions(patientReason);
        return NextResponse.json({ questions });
    } catch (error) {
        console.error('Error generation questions:', error);
        return NextResponse.json(
            { error: 'Failed to create questions' },
            { status: 500 }
        );
    }
};