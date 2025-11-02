"use client";

import { useState, useEffect } from 'react';
import { useUser } from '@clerk/nextjs';
import { SignInButton } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const { isLoaded, isSignedIn, user } = useUser();
  const [showModal, setShowModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState('');
  const [doctorEmail, setDoctorEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const router = useRouter();

  // Function to handle redirects based on user role
  function redirectBasedOnRole(userRole: string) {
    if (userRole === 'doctor') {
      router.push('/doctor-dashboard');
    } else if (userRole === 'receptionist') {
      router.push('/receptionist-dashboard');
    }
  }

  // Modified useEffect to handle both cases: user has a role and user does not
  useEffect(() => {
    if (isLoaded && isSignedIn) {
      const userRole = user?.publicMetadata?.role as string | undefined;
      if (userRole) {
        // If the user has a role, redirect immediately
        redirectBasedOnRole(userRole);
      } else {
        // If the user does not have a role, show the modal
        setShowModal(true);
      }
    }
  }, [isLoaded, isSignedIn, user]);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const requestData = {
        role: selectedRole,
        userId: user?.id,
        doctorEmail: '',
      };

      // If receptionist role, add doctor email to the request
      if (selectedRole === 'receptionist') {
        requestData['doctorEmail'] = doctorEmail;
      }

      const response = await fetch('/api/webhook', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestData),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        // Reload the page to fetch the updated user data
        window.location.reload();
      } else {
        // Display the specific error message from the API or a default one
        setErrorMessage(data.error || 'Failed to set role. Please try again.');
      }
    } catch (error) {
      console.error('Error setting role:', error);
      setErrorMessage('An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render modal if showModal is true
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
      ) : (<div>
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center">
            <div className="bg-white p-6 rounded-lg shadow-lg w-96">
              <h2 className="text-xl font-semibold text-gray-900">Select Your Role</h2>
              {errorMessage && (
                <div className="mt-3 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                  {errorMessage}
                </div>
              )}
              <select
                className="border border-gray-300 p-3 rounded w-full mt-3 text-gray-800"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                disabled={isSubmitting}
              >
                <option value="">Select Role</option>
                <option value="doctor">Doctor</option>
                <option value="receptionist">Receptionist</option>
              </select>

              {selectedRole === 'receptionist' && (
                <div className="mt-3">
                  <label className="block text-gray-700 text-sm font-medium mb-1">
                    Assigned Doctor's Email
                  </label>
                  <input
                    type="email"
                    className="border border-gray-300 p-3 rounded w-full text-gray-800"
                    placeholder="doctor@example.com"
                    value={doctorEmail}
                    onChange={(e) => setDoctorEmail(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>
              )}

              <button
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded w-full mt-4"
                onClick={handleSubmit}
                disabled={
                  !selectedRole ||
                  isSubmitting ||
                  (selectedRole === 'receptionist' && !doctorEmail)
                }
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center">
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></span>
                    Submitting...
                  </span>
                ) : "Submit"}
              </button>
            </div>
          </div>
        )}
      </div>
      )}
    </>
  );
}