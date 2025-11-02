import OpenAI from 'openai';
import { z } from 'zod';
import { zodResponseFormat } from 'openai/helpers/zod';

const client = new OpenAI({
    baseURL: "https://gateway.helicone.ai/v1/",
    apiKey: process.env.NEBIUS_API_KEY,
    defaultHeaders: {
        "Helicone-Auth": `Bearer ${process.env.HELICONE_API_KEY}`,
        "Helicone-Target-URL": "https://api.studio.nebius.ai/v1/",
        "Helicone-Property-App": "brizai",
    },
});

// Test Schema
const TestSchema = z.array(z.string().min(2, "Lab Test name is required")).min(1).max(3);

const MedicinesSchema = z.array(
    z.object({
        medicine_name: z.string().min(1, "Medicine name is required"),
        brand_name: z.string().min(1, "Brand name is required"),
        duration_days: z.number().positive("Duration must be a positive number"),
        frequency: z.string().min(1, "Frequency is required"),
        with_food: z.boolean(),
    })
).min(1).max(3);

// Medication Schema is Tests + Medicines
const MedicationSchema = z.object({
    tests: TestSchema,
    medicines: MedicinesSchema,
});

// Diagnosis Schema
const DiagnosisSchema = z.object({
    diagnoses: z.array(z.string().min(20, "Diagnosis name is required").max(60)).length(3),
});

const systemPrompt1 = `You are an AI medical assistant trained to provide preliminary medical assessments. Your role is to:

1. Carefully analyze patient information, symptoms, and vital signs
2. Provide evidence-based diagnostic possibilities

Guidelines:
- Always maintain medical accuracy and evidence-based reasoning
- Consider patient's full medical history, including pre-existing conditions and medications

Remember: Your role is to assist in medical decision-making, not replace professional medical judgment.`;

const systemPrompt2 = `You are an AI medical assistant trained to provide preliminary medical assessments. Your role is to:

1. Carefully analyze patient information, symptoms, and vital signs
2. Provide Medication Plan give the diagnosis provided in JSON format
3. The medication plan should include the following:
    - Recommended tests
    - Prescribed medications with dosage and instructions

Guidelines:
- Always maintain medical accuracy and evidence-based reasoning
- Consider patient's full medical history, including pre-existing conditions and medications
`

const generateTreatment1 = async (summaryOfPatient: string) => {
    const response = await client.chat.completions.create({
        model: "aaditya/Llama3-OpenBioLLM-8B",
        messages: [
            {
                role: "system",
                content: systemPrompt1,
            },
            {
                role: "user",
                content: summaryOfPatient,
            },
        ],
        // @ts-expect-error eslint-disable-next-line
        extra_body: {
            guided_json: zodResponseFormat(DiagnosisSchema, "Diagnosis").json_schema.schema,
        },
    });
    const responseJson = response.choices[0].message;
    return responseJson;
}

const generateTreatment2 = async (summaryOfPatient: string, diagnosis: string) => {
    const response = await client.chat.completions.create({
        model: "aaditya/Llama3-OpenBioLLM-8B",
        messages: [
            {
                role: "system",
                content: systemPrompt2,
            },
            {
                role: "user",
                content: `Patient summary: ${summaryOfPatient}\nDiagnosis: ${diagnosis}`,
            }
        ],
        // @ts-expect-error openai-sdk-error
        extra_body: {
            guided_json: zodResponseFormat(MedicationSchema, "Medication").json_schema.schema,
        },
    });
    const responseJson = response.choices[0].message;
    return responseJson;
}

const patientReason = `Patient has lesion in eye, she has been experiencing pain and redness in the eye for the past 2 days. She has been using eye drops but the pain has not subsided. She has no history of eye injury or surgery. She has no other symptoms. She has no known allergies. She is not taking any medications.`;

export const generateTreatment = async (summaryOfPatient: string) => {
    const response = await generateTreatment1(summaryOfPatient);
    const responseJson = JSON.parse(response.content as string);
    const finalJson: { [key: string]: any } = {};
    const diagnoses = responseJson.diagnoses;
    for (const diagnosis of diagnoses) {
        const treatment = await generateTreatment2(summaryOfPatient, diagnosis);
        finalJson[diagnosis] = JSON.parse(treatment.content as string);
    }
    return finalJson;
}