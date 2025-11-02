'use client';

import { SignInButton, useSession, useUser } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Appointment, User, appointments, users } from '@/app/schema';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/app/db/client';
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
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [receptionistAppointments, setReceptionistAppointments] = useState<AppointmentWithPatient[]>([]);
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [dataLoading, setDataLoading] = useState(true);
    const { session } = useSession();
    const [stats, setStats] = useState({
        totalToday: 0,
        pendingToday: 0,
        completedToday: 0,
        upcomingToday: 0,
        totalPatients: 0
    });
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');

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
                const authToken = await session.getToken({ "template": "neon_rls" });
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

                setReceptionistAppointments(response as AppointmentWithPatient[]);

                // Calculate stats based on appointment status
                const statCounts = {
                    totalToday: response.length,
                    pendingToday: 0,
                    completedToday: 0,
                    upcomingToday: 0,
                    totalPatients: response.length
                };

                // Count appointments by status
                response.forEach(appointment => {
                    if (appointment.status === 'pending') {
                        statCounts.pendingToday++;
                    } else if (appointment.status === 'completed') {
                        statCounts.completedToday++;
                    } else if (appointment.status === 'postponed') {
                        statCounts.upcomingToday++;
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


    const handleDateSelect = (date: Date | undefined) => {
        if (date) {
            setSelectedDate(date);
            setIsOpen(false);
        }
    };

    // Filter appointments based on search query and status filter
    const filteredAppointments = receptionistAppointments.filter((appointment) => {
        // Filter by search query
        const matchesSearch = searchQuery === '' ||
            appointment.patient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            appointment.reason.toLowerCase().includes(searchQuery.toLowerCase());

        // Filter by status
        const matchesStatus = filterStatus === 'all' ||
            appointment.status === filterStatus;

        return matchesSearch && matchesStatus;
    });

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
            ) : user?.publicMetadata?.role !== 'receptionist' ? (
                <div className="fixed inset-0 flex items-center justify-center bg-gray-100">
                    <div className="bg-white p-8 rounded-lg shadow-lg border-l-4 border-blue-300 max-w-md w-full">
                        <h1 className="text-2xl font-bold text-blue-500 mb-4">🩺 Access Denied</h1>
                        <p className="text-gray-700">You do not have permission to access this page.</p>
                        <button
                            onClick={() => window.location.href = '/'}
                            className="mt-6 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors"
                        >
                            Return to Home
                        </button>
                    </div>
                </div>
            ) :
                (<div className="min-h-screen bg-gray-50">
                    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 space-y-4 md:space-y-0">
                            <div>
                                <h1 className="text-3xl font-bold text-gray-900">Receptionist Dashboard</h1>
                                <p className="mt-1 text-sm text-gray-500">
                                    Manage appointments for {format(selectedDate, 'MMMM do, yyyy')}
                                </p>
                            </div>
                            <div className="flex items-center gap-4">
                                <button
                                    onClick={() => router.push('/add-patient')}
                                    className="h-10 px-4 bg-blue-600 text-white text-sm font-medium rounded-lg shadow-sm hover:bg-blue-700 transition-all"
                                >
                                    New Appointment
                                </button>

                                <div className="flex flex-col">
                                    <label className="text-sm font-medium">Choose Date</label>
                                    <Popover open={isOpen} onOpenChange={setIsOpen}>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                className="h-10 w-[240px] flex items-center pl-3 text-left font-normal"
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
                                                disabled={(date) =>
                                                    date > new Date() || date < new Date("1900-01-01")
                                                }
                                                initialFocus
                                            />
                                        </PopoverContent>
                                    </Popover>
                                    <p className="text-sm text-gray-500">Select a date to view appointments</p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
                                <p className="text-sm font-medium text-gray-500">Total Appointments</p>
                                <p className="mt-2 text-3xl font-bold text-blue-600">{stats.totalToday}</p>
                            </div>
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
                                <p className="text-sm font-medium text-gray-500">Pending</p>
                                <p className="mt-2 text-3xl font-bold text-yellow-600">{stats.pendingToday}</p>
                            </div>
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
                                <p className="text-sm font-medium text-gray-500">Completed</p>
                                <p className="mt-2 text-3xl font-bold text-green-600">{stats.completedToday}</p>
                            </div>
                            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 transition-all hover:shadow-md">
                                <p className="text-sm font-medium text-gray-500">Postponed</p>
                                <p className="mt-2 text-3xl font-bold text-purple-600">{stats.upcomingToday}</p>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-6">
                            <div className="p-4">
                                <div className="flex flex-col md:flex-row md:items-center space-y-4 md:space-y-0 md:space-x-4">
                                    <div className="flex-1">
                                        <input
                                            type="text"
                                            placeholder="Search patients..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-black"
                                        />
                                    </div>
                                    <select
                                        value={filterStatus}
                                        onChange={(e) => setFilterStatus(e.target.value)}
                                        className="px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    >
                                        <option value="all">All Status</option>
                                        <option value="pending">Pending</option>
                                        <option value="completed">Completed</option>
                                        <option value="postponed">Postponed</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                            <div className="p-6">
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">Today's Schedule</h2>

                                {dataLoading ? (
                                    <div className="text-center py-8">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                                        <p className="mt-2 text-sm text-gray-500">Loading appointments...</p>
                                    </div>
                                ) : filteredAppointments.length === 0 ? (
                                    <div className="text-center py-12">
                                        <div className="text-gray-400 mb-2">
                                            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                            </svg>
                                        </div>
                                        <p className="text-gray-500">No appointments found</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {filteredAppointments.map((appointment) => (
                                            <div
                                                key={appointment.id}
                                                className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl border border-gray-100 hover:border-gray-200 transition-all hover:shadow-sm bg-white"
                                            >
                                                <div className="flex items-center space-x-4 mb-4 md:mb-0">
                                                    <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center">
                                                        <span className="text-sm font-medium text-blue-600">#{appointment.id}</span>
                                                    </div>
                                                    <div>
                                                        <h3 className="text-lg font-medium text-gray-900">{appointment?.patient?.name}</h3>
                                                        <div className="flex items-center mt-1 text-sm text-gray-500">
                                                            <span>{appointment?.patient?.age} years</span>
                                                            <span className="mx-2">•</span>
                                                            <span>{format(new Date(appointment.created_at), 'h:mm a')}</span>
                                                            <span className="mx-2">•</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center space-x-3">
                                                    {getStatusBadge(appointment.status)}
                                                    <button
                                                        onClick={() => router.push(`/edit-appointment/${appointment.id}`)}
                                                        className="px-4 py-2 rounded-lg text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-all"
                                                    >
                                                        Edit
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>)}
        </>
    );
}
