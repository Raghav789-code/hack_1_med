"use client";

import { SignInButton, useUser, useSession } from '@clerk/nextjs';
import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import { db } from '@/app/db/client';
import { Appointment, User, appointments, users } from '@/app/schema';
import { desc, eq, sql } from 'drizzle-orm';
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import { Button } from "@/components/ui/button";

type AppointmentWithPatient = Appointment & {
    patient: Pick<User, 'name' | 'age'>
};

export default function DoctorDashboard() {
    const { isLoaded, isSignedIn, user } = useUser();
    const { session } = useSession();
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [doctorAppointments, setDoctorAppointments] = useState<AppointmentWithPatient[]>([]);
    const [dataLoading, setDataLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
    const [stats, setStats] = useState({
        total: 0,
        pending: 0,
        completed: 0,
        upcoming: 0
    });

    const handleDateSelect = (date: Date | undefined) => {
        if (date) {
            setSelectedDate(date);
            setIsOpen(false);
        }
    };

    useEffect(() => {
        const fetchAppointments = async () => {
            if (!session) {
                return;
            }
            try {
                setDataLoading(true);
                const monthAsString = ((selectedDate?.getMonth() || 0) + 1).toString().padStart(2, '0');
                const dayAsString = (selectedDate?.getDate() || 1).toString().padStart(2, '0');
                const dateStr = `${selectedDate?.getFullYear()}-${monthAsString}-${dayAsString}`;
                const authToken = await session.getToken({ template: "neon_rls" });
                if (!authToken) {
                    return;
                }

                const response = await db
                    .$withAuth(authToken)
                    .select({
                        id: appointments.id,
                        patientId: appointments.patientId,
                        doctorId: appointments.doctorId,
                        receptionistId: appointments.receptionistId,
                        created_at: appointments.created_at,
                        updated_at: appointments.updated_at,
                        reason: appointments.reason,
                        status: appointments.status, // Added status field
                        aiResponse: appointments.aiResponse,
                        initialAIQuestionResponse: appointments.initialAIQuestionResponse,
                        patient: {
                            name: users.name,
                            age: users.age,
                        }
                    })
                    .from(appointments)
                    .innerJoin(users, eq(appointments.patientId, users.userId))
                    .where(sql`DATE(${appointments.created_at}) = ${dateStr}`)
                    .orderBy(desc(appointments.updated_at));

                setDoctorAppointments(response as AppointmentWithPatient[]);

                // Calculate stats based on appointment status
                const statCounts = {
                    total: response.length,
                    pending: 0,
                    completed: 0,
                    upcoming: 0
                };

                response.forEach(appointment => {
                    if (appointment.status === 'pending') {
                        statCounts.pending++;
                    } else if (appointment.status === 'completed') {
                        statCounts.completed++;
                    } else if (appointment.status === 'postponed') {
                        statCounts.upcoming++;
                    }
                });

                setStats(statCounts);
                setDataLoading(false);

            } catch (error) {
                if (error instanceof Error) {
                    alert(error.message);
                } else {
                    console.error(error);
                    alert('An unknown error occurred');
                }
            }
        }
        fetchAppointments();
    }, [selectedDate, user, session]);

    const handleStartConsultation = (appointmentId: number) => {
        router.push(`/consultation/${appointmentId}`);
    };

    // Helper function to get the appropriate status badge
    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'completed':
                return (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-50 text-green-700">
                        Completed
                    </span>
                );
            case 'pending':
                return (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-yellow-50 text-yellow-700">
                        Pending
                    </span>
                );
            case 'postponed':
                return (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-50 text-blue-700">
                        Postponed
                    </span>
                );
            case 'cancelled':
                return (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-50 text-red-700">
                        Cancelled
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-gray-50 text-gray-700">
                        {status || 'Unknown'}
                    </span>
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
                <SignInButton />
            ) : user?.publicMetadata?.role !== 'doctor' ? (
                <div className="fixed inset-0 flex items-center justify-center bg-gray-100">
                    <div className="bg-white p-8 rounded-lg shadow-lg border-l-4 border-blue-300 max-w-md w-full">
                        <h1 className="text-2xl font-bold text-blue-500 mb-4">🩺  Access Denied</h1>
                        <p className="text-gray-700">You do not have permission to access this page.</p>
                        <button
                            onClick={() => window.location.href = '/'}
                            className="mt-6 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
                        >
                            Return to Home
                        </button>
                    </div>
                </div>
            ) : (
                <div className="min-h-screen bg-gray-50">
                    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 space-y-4 md:space-y-0">
                            <div>
                                <h1 className="text-3xl font-bold text-gray-900">Doctor Dashboard</h1>
                                <p className="mt-1 text-sm text-gray-500">
                                    Manage your appointments for {format(selectedDate!, 'MMMM do, yyyy')}
                                </p>
                            </div>
                            <div className="flex flex-col">
                                <label className="text-sm font-medium">Choose Date</label>
                                <Popover open={isOpen} onOpenChange={setIsOpen}>
                                    <PopoverTrigger asChild>
                                        <Button
                                            variant="outline"
                                            className={`w-[240px] pl-3 text-left font-normal ${!selectedDate ? "text-muted-foreground" : ""
                                                }`}
                                        >
                                            {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar
                                            mode="single"
                                            selected={selectedDate}
                                            onSelect={handleDateSelect}
                                            disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                                            initialFocus
                                        />
                                    </PopoverContent>
                                </Popover>
                                <p className="text-sm text-gray-500">Select a date to view appointments</p>
                            </div>

                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                            {[
                                { label: 'Total Appointments', value: stats.total, color: 'text-blue-600' },
                                { label: 'Pending', value: stats.pending, color: 'text-yellow-600' },
                                { label: 'Completed', value: stats.completed, color: 'text-green-600' },
                                { label: 'Postponed', value: stats.upcoming, color: 'text-purple-600' },
                            ].map(({ label, value, color }) => (
                                <div
                                    key={label}
                                    className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 transition-all hover:shadow-md"
                                >
                                    <p className="text-sm font-medium text-gray-500">{label}</p>
                                    <p className={`mt-2 text-3xl font-bold ${color}`}>{value}</p>
                                </div>
                            ))}
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                            <div className="p-6">
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">Today's Schedule</h2>

                                {dataLoading ? (
                                    <div className="text-center py-8">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                                        <p className="mt-2 text-sm text-gray-500">Loading appointments...</p>
                                    </div>
                                ) : doctorAppointments.length === 0 ? (
                                    <div className="text-center py-12">
                                        <div className="text-gray-400 mb-2">
                                            <svg
                                                className="mx-auto h-12 w-12"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                                />
                                            </svg>
                                        </div>
                                        <p className="text-gray-500">No appointments scheduled for today</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {doctorAppointments.map((appointment) => (
                                            <div
                                                key={appointment.id}
                                                className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl border border-gray-100 hover:border-gray-200 transition-all hover:shadow-sm bg-white"
                                            >
                                                <div className="flex items-center space-x-4 mb-4 md:mb-0">
                                                    <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center">
                                                        <span className="text-sm font-medium text-blue-600">
                                                            #{appointment.id}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <h3 className="text-lg font-medium text-gray-900">
                                                            {appointment.patient.name}
                                                        </h3>
                                                        <div className="flex items-center mt-1 text-sm text-gray-500">
                                                            <span>{appointment?.patient?.age} years</span>
                                                            <span className="mx-2">•</span>
                                                            <span>
                                                                {format(new Date(appointment.created_at), 'h:mm a')}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center space-x-3">
                                                    {getStatusBadge(appointment.status)}
                                                    {appointment.status === 'pending' && (
                                                        <button
                                                            onClick={() => handleStartConsultation(appointment.id)}
                                                            className="px-4 py-2 rounded-lg text-sm font-medium transition-all bg-blue-600 text-white hover:bg-blue-700 shadow-sm hover:shadow"
                                                        >
                                                            Start Consultation
                                                        </button>
                                                    )}
                                                    {appointment.status === 'completed' && (
                                                        <button
                                                            onClick={() => handleStartConsultation(appointment.id)}
                                                            className="px-4 py-2 rounded-lg text-sm font-medium transition-all bg-green-600 text-white hover:bg-green-700 shadow-sm hover:shadow"
                                                        >
                                                            View Details
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
