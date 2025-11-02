'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import BodyPartModal from '@/app/components/BodyPartModal';
import { useUser } from '@clerk/nextjs';
import { SignInButton } from '@clerk/nextjs';

interface PatientData {
    name: string;
    age: number;
    gender: string;
    phone: string;
    reason: string;
    medicalHistory: string[];
    aiQuestions: {
        question: string;
        answer: string;
        selectedOption?: string;
        status: 'pending' | 'answered' | 'skipped';
        customAnswer?: string;
    }[];
}

interface TranslatedQuestion {
    question: string;
    options: Array<{
        label: string;
        value: string;
        explanation?: string;
    }>;
}

const commonDiseases = [
    'Diabetes',
    'Hypertension',
    'Asthma',
    'Heart Disease',
    'Arthritis',
    'Thyroid Disorder',
    'None'
];

export default function AddPatient() {
    const router = useRouter();
    const { isLoaded, isSignedIn, user } = useUser();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [showCustomAnswer, setShowCustomAnswer] = useState<number | null>(null);
    const [isBodyPartModalOpen, setIsBodyPartModalOpen] = useState(false);
    const [translatedQuestions, setTranslatedQuestions] = useState<TranslatedQuestion[]>([]);
    const [patientData, setPatientData] = useState<PatientData>({
        name: '',
        age: 0,
        gender: '',
        phone: '',
        reason: '',
        medicalHistory: [],
        aiQuestions: []
    });

    const formatPhoneNumber = (value: string) => {
        const phone = value.replace(/\D/g, '');
        if (phone.length <= 10) {
            return phone;
        }
        return phone.slice(0, 10);
    };

    const handleBasicDetailsSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const questionsByAI = await fetch("/api/generate-reception-questions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                patientReason: `The patient has Medical History as: ${patientData.medicalHistory.join(', ')}.\nThe reason for their visit is ${patientData.reason}.`,
            }),
        });
        const respJson = await questionsByAI.json();
        console.log(respJson);
        setTranslatedQuestions(respJson.questions as unknown as TranslatedQuestion[]);
        setStep(2);
    };

    const handleQuestionsSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setStep(3);
    };

    const handleBodyPartSelect = (bodyPart: string) => {
        setPatientData(prev => ({
            ...prev,
            reason: prev.reason ? `${prev.reason}, ${bodyPart}` : bodyPart
        }));
    };

    const handleConfirmation = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/patients', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    name: patientData.name,
                    age: patientData.age,
                    gender: patientData.gender,
                    phone: patientData.phone,
                    reason: patientData.reason,
                    medicalHistory: patientData.medicalHistory,
                    aiResponses: patientData.aiQuestions,
                    doctorId: user?.publicMetadata?.doctorId,
                    receptionistId: user?.id,
                }),
            });

            if (!response.ok) {
                throw new Error('Failed to save patient');
            }

            router.push('/receptionist-dashboard');
        } catch (error) {
            console.error('Error saving patient:', error);
            alert('Failed to save patient. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const renderStep = () => {
        switch (step) {
            case 1:
                return (
                    <div className="p-8">
                        <div className="mb-8">
                            <h2 className="text-2xl font-semibold text-gray-800">New Patient Registration</h2>
                            <p className="mt-1 text-gray-500">Please fill in the patient&apos;s information</p>
                        </div>

                        <form onSubmit={handleBasicDetailsSubmit} className="space-y-8">
                            <section className="bg-white p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 mb-6">Personal Information</h3>
                                <div className="grid grid-cols-2 gap-6">
                                    <div className="col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                                        <input
                                            type="text"
                                            required
                                            value={patientData.name}
                                            onChange={(e) => setPatientData({ ...patientData, name: e.target.value })}
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                            placeholder="Enter patient's full name"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Age</label>
                                        <input
                                            type="number"
                                            required
                                            value={patientData.age || ''}
                                            onChange={(e) => setPatientData({ ...patientData, age: parseInt(e.target.value) })}
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                            placeholder="Age"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                                        <select
                                            required
                                            value={patientData.gender}
                                            onChange={(e) => setPatientData({ ...patientData, gender: e.target.value })}
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                        >
                                            <option value="">Select gender</option>
                                            <option value="male">Male</option>
                                            <option value="female">Female</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>

                                    <div className="col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                                        <input
                                            type="tel"
                                            required
                                            value={patientData.phone}
                                            onChange={(e) => setPatientData({ ...patientData, phone: formatPhoneNumber(e.target.value) })}
                                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                            placeholder="Enter phone number"
                                            maxLength={10}
                                        />
                                    </div>
                                </div>
                            </section>

                            <section className="bg-white p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 mb-6">Medical History</h3>
                                <div className="flex flex-wrap gap-3">
                                    {commonDiseases.map((disease) => (
                                        <button
                                            key={disease}
                                            type="button"
                                            onClick={() => {
                                                const newHistory = patientData.medicalHistory.includes(disease)
                                                    ? patientData.medicalHistory.filter(d => d !== disease)
                                                    : [...patientData.medicalHistory, disease];
                                                setPatientData({ ...patientData, medicalHistory: newHistory });
                                            }}
                                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${patientData.medicalHistory.includes(disease)
                                                ? 'bg-blue-50 text-blue-700 ring-2 ring-blue-600/50'
                                                : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                                                }`}
                                        >
                                            {disease}
                                        </button>
                                    ))}
                                </div>
                            </section>

                            <section className="bg-white p-6 rounded-xl border border-gray-200">
                                <div className="flex justify-between items-center mb-6">
                                    <h3 className="text-lg font-medium text-gray-900">Reason for Visit</h3>
                                    <button
                                        type="button"
                                        onClick={() => setIsBodyPartModalOpen(true)}
                                        className="inline-flex items-center px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors gap-2"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
                                        </svg>
                                        Select Body Part
                                    </button>
                                </div>
                                <textarea
                                    required
                                    value={patientData.reason}
                                    onChange={(e) => setPatientData({ ...patientData, reason: e.target.value })}
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                    rows={4}
                                    placeholder="Describe the reason for visit"
                                />
                            </section>

                            <div className="pt-6 border-t border-gray-200">
                                <button
                                    type="submit"
                                    className="w-full px-6 py-3 text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:ring-4 focus:ring-blue-500/50 transition-all font-medium"
                                >
                                    Continue to Health Assessment
                                </button>
                            </div>
                        </form>
                    </div>
                );

            case 2:
                return (
                    <div className="p-8">
                        <div className="mb-8 flex justify-between items-center">
                            <div>
                                <h2 className="text-2xl font-semibold text-gray-800">Health Assessment</h2>
                                <p className="mt-1 text-gray-500">Please answer the following questions about the patient&apos;s health</p>
                            </div>
                        </div>

                        <form onSubmit={handleQuestionsSubmit}>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {translatedQuestions.map((qa, index) => (
                                    <div key={index} className="bg-white p-6 rounded-xl border border-gray-200">
                                        <h3 className="text-lg font-medium text-gray-900 mb-4">{qa.question}</h3>

                                        <div className="space-y-3">
                                            {qa.options.map((option) => (
                                                <label
                                                    key={option.value}
                                                    className={`block p-4 rounded-lg cursor-pointer transition-all ${patientData.aiQuestions[index]?.selectedOption === option.value
                                                        ? 'bg-blue-50 ring-2 ring-blue-500'
                                                        : 'bg-gray-50 border border-gray-200 hover:bg-gray-100'
                                                        }`}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <input
                                                            type="radio"
                                                            name={`question-${index}`}
                                                            value={option.value}
                                                            checked={patientData.aiQuestions[index]?.selectedOption === option.value}
                                                            onChange={(e) => {
                                                                const updatedQuestions = [...patientData.aiQuestions];
                                                                updatedQuestions[index] = {
                                                                    question: translatedQuestions[index].question,
                                                                    selectedOption: e.target.value,
                                                                    answer: option.label,
                                                                    status: 'answered',
                                                                    customAnswer: '' // Clear custom answer when selecting a predefined option
                                                                };
                                                                setPatientData({
                                                                    ...patientData,
                                                                    aiQuestions: updatedQuestions
                                                                });
                                                                setShowCustomAnswer(null);
                                                            }}
                                                            className="mt-1 h-4 w-4 text-blue-600 border-gray-300"
                                                        />
                                                        <div className="flex-1">
                                                            <p className="font-medium text-gray-900">{option.label}</p>
                                                            {option.explanation && (
                                                                <p className="text-sm text-gray-500 mt-1">{option.explanation}</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </label>
                                            ))}

                                            <div className="flex items-center gap-4 pt-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowCustomAnswer(index)}
                                                    className="text-sm font-medium text-blue-600 hover:text-blue-700"
                                                >
                                                    + Add Custom Answer
                                                </button>
                                                <div className="h-4 w-px bg-gray-200" />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const updatedQuestions = [...patientData.aiQuestions];
                                                        updatedQuestions[index] = {
                                                            question: translatedQuestions[index].question,
                                                            selectedOption: '',
                                                            answer: 'Skipped',
                                                            status: 'skipped',
                                                            customAnswer: ''
                                                        };
                                                        setPatientData({
                                                            ...patientData,
                                                            aiQuestions: updatedQuestions
                                                        });
                                                        setShowCustomAnswer(null);
                                                    }}
                                                    className="text-sm font-medium text-gray-600 hover:text-gray-700"
                                                >
                                                    Skip Question
                                                </button>
                                            </div>

                                            {showCustomAnswer === index && (
                                                <div className="mt-3">
                                                    <textarea
                                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                                                        rows={3}
                                                        placeholder="Enter custom answer..."
                                                        value={patientData.aiQuestions[index]?.customAnswer || ''}
                                                        onChange={(e) => {
                                                            const updatedQuestions = [...patientData.aiQuestions];
                                                            updatedQuestions[index] = {
                                                                question: translatedQuestions[index].question,
                                                                customAnswer: e.target.value,
                                                                answer: e.target.value,
                                                                selectedOption: '',  // Clear selected option when using custom answer
                                                                status: e.target.value ? 'answered' : 'pending'
                                                            };
                                                            setPatientData({
                                                                ...patientData,
                                                                aiQuestions: updatedQuestions
                                                            });
                                                        }}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-8 pt-6 border-t border-gray-200 flex gap-4">
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="flex-1 px-6 py-3 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 focus:ring-4 focus:ring-gray-200/50 transition-all font-medium"
                                >
                                    Back
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-6 py-3 text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:ring-4 focus:ring-blue-500/50 transition-all font-medium"
                                >
                                    Review Information
                                </button>
                            </div>
                        </form>

                    </div>
                );

            case 3:
                return (
                    <div className="p-8">
                        <div className="mb-8">
                            <h2 className="text-2xl font-semibold text-gray-800">Review & Confirm</h2>
                            <p className="mt-1 text-gray-500">Please review all information before confirming</p>
                        </div>

                        <div className="space-y-6">
                            {/* Personal Information */}
                            <section className="bg-white p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 mb-6">Personal Information</h3>
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Full Name</label>
                                        <p className="mt-1 text-gray-900">{patientData.name}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Age</label>
                                        <p className="mt-1 text-gray-900">{patientData.age}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Gender</label>
                                        <p className="mt-1 text-gray-900 capitalize">{patientData.gender}</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-500">Phone</label>
                                        <p className="mt-1 text-gray-900">{patientData.phone}</p>
                                    </div>
                                </div>
                            </section>

                            {/* Reason for Visit */}
                            <section className="bg-white p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 mb-6">Reason for Visit</h3>
                                <p className="text-gray-900">{patientData.reason}</p>
                            </section>

                            {/* Medical History */}
                            <section className="bg-white p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 mb-6">Medical History</h3>
                                <div className="flex flex-wrap gap-2">
                                    {patientData.medicalHistory.map((disease) => (
                                        <span
                                            key={disease}
                                            className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-50 text-blue-700"
                                        >
                                            {disease}
                                        </span>
                                    ))}
                                </div>
                            </section>

                            {/* Health Assessment */}
                            <section className="bg-white p-6 rounded-xl border border-gray-200">
                                <h3 className="text-lg font-medium text-gray-900 mb-6">Health Assessment</h3>
                                <div className="space-y-6">
                                    {patientData.aiQuestions.map((qa, index) => (
                                        <div key={index} className="pb-6 border-b border-gray-100 last:border-0 last:pb-0">
                                            <h4 className="font-medium text-gray-900">{qa.question}</h4>
                                            <p className="mt-2 text-gray-600">{qa.answer}</p>
                                        </div>
                                    ))}
                                </div>
                            </section>

                            <div className="pt-6 border-t border-gray-200 flex gap-4">
                                <button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="flex-1 px-6 py-3 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 focus:ring-4 focus:ring-gray-200/50 transition-all font-medium"
                                >
                                    Back
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmation}
                                    disabled={loading}
                                    className="flex-1 px-6 py-3 text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:ring-4 focus:ring-blue-500/50 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? (
                                        <span className="flex items-center justify-center">
                                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            Saving...
                                        </span>
                                    ) : (
                                        'Confirm & Save'
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                );
        }
    };

    return (
        <>
            {!isLoaded ? (
                <div className="fixed inset-0 flex justify-center items-center bg-opacity-50 bg-black">
                    <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500"></div>
                </div>
            ) : !isSignedIn ? (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
                    <SignInButton />
                </div>
            ) : (
                <div className="min-h-screen bg-gray-50 py-12 px-6">
                    <div className="max-w-4xl mx-auto mb-8">
                        <nav aria-label="Progress">
                            <ol className="flex items-center justify-between">
                                {[
                                    { step: 1, name: 'Patient Information' },
                                    { step: 2, name: 'Health Assessment' },
                                    { step: 3, name: 'Review & Confirm' }
                                ].map((item, itemIdx) => (
                                    <li key={item.name} className="relative flex-1">
                                        <div className="flex items-center">
                                            <div className={`relative flex h-10 w-10 items-center justify-center rounded-full ${step >= item.step
                                                ? 'bg-blue-600 text-white'
                                                : 'bg-gray-100 text-gray-500'
                                                }`}>
                                                <span className="text-sm font-medium">{item.step}</span>
                                            </div>
                                            <div className="ml-4 min-w-0 flex-1">
                                                <span className={`text-sm font-medium ${step >= item.step ? 'text-gray-900' : 'text-gray-500'
                                                    }`}>
                                                    {item.name}
                                                </span>
                                            </div>
                                            {itemIdx !== 2 && (
                                                <div className={`hidden md:block w-24 h-0.5 mx-4 ${step > item.step ? 'bg-blue-600' : 'bg-gray-200'
                                                    }`} />
                                            )}
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        </nav>
                    </div>

                    <div className="max-w-4xl mx-auto">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
                            {renderStep()}
                        </div>
                    </div>

                    <BodyPartModal
                        isOpen={isBodyPartModalOpen}
                        onClose={() => setIsBodyPartModalOpen(false)}
                        onBodyPartSelect={handleBodyPartSelect}
                    />
                </div>
            )}
        </>
    );
}
