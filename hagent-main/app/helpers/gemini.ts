import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
const genAI = new GoogleGenerativeAI(process.env.GENERATIVE_API_KEY!);

const schema = {
    description: "List of Questions",
    type: SchemaType.ARRAY,
    items: {
        type: SchemaType.OBJECT,
        properties: {
            question: {
                type: SchemaType.STRING,
                description: "Question to ask the patient",
                nullable: false,
            },
            options: {
                type: SchemaType.ARRAY,
                items: {
                    type: SchemaType.OBJECT,
                    properties: {
                        value: {
                            type: SchemaType.STRING,
                            description: "Possible value of the option",
                            nullable: false,
                        },
                        label: {
                            type: SchemaType.STRING,
                            description: "Label of the option",
                            nullable: false,
                        },
                        explanation: {
                            type: SchemaType.STRING,
                            description: "Explanation of the option",
                            nullable: false,
                        },
                    },
                    required: ["value", "label", "explanation"],
                },
                description: "Possible options for the question",
                nullable: false,
            },
        },
        required: ["question", "options"],
    },
};

const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: `You are a Medical AI assistant trained to provide preliminary medical assessments. Your role is to carefully analyze patient information, symptoms, and vital signs and ask the user a series of questions to understand their condition, the questions will contain options and explanations to help the user provide accurate information. Return a JSON array where each individual element is an object containing exactly two keys: "question" and "options", where each option is an object containing exactly three keys: "value", "label", and "explanation".
- "question":  A string that contains the text of the question to be asked.
- "options":  
  - A JSON array where each element is an object representing a possible answer option.  
  - Each option object must contain exactly three keys:
    - "value": A string representing the underlying value of the option.
    - "label": A string representing the display label for the option.
    - "explanation": A string that provides additional details or context about the option.

This structure ensures that every question has an associated list of options, and each option has a defined value, label, and explanation.`,
    generationConfig: {
        responseMimeType: "application/json",
        // @ts-expect-error gemini-sdk-error
        responseSchema: schema
    }
}, {
    baseUrl: "https://gateway.helicone.ai",
    customHeaders: {
        'Helicone-Auth': `Bearer ${process.env.HELICONE_API_KEY}`,
        'Helicone-Target-URL': 'https://generativelanguage.googleapis.com',
        "Helicone-Property-App": "brizai",
    }
});

export const generateGeminiQuestions = async (summaryOfPatient: string) => {
    const response = await model.generateContent(summaryOfPatient);
    const responseJson = JSON.parse(response.response.text() as string);
    return responseJson;
};