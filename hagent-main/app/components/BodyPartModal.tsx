import React from 'react';
import HumanBodyModel from './HumanBodyModel';

interface BodyPartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBodyPartSelect: (bodyPart: string) => void;
}

export default function BodyPartModal({ isOpen, onClose, onBodyPartSelect }: BodyPartModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-[500px] max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 border-b pb-4">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Anatomical Region Selection</h2>
            <p className="text-sm text-gray-600 mt-1">Click on the relevant anatomical region to add it to the patient&apos;s record</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <div className="bg-gray-50 rounded-lg p-4 mb-4">
          <div className="flex items-center text-sm text-gray-600 mb-2">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Instructions
          </div>
          <ul className="text-sm text-gray-600 space-y-1 ml-6 list-disc">
            <li>Click on any highlighted region of the anatomical model</li>
            <li>Use the toggle button to switch between anterior and posterior views</li>
            <li>Hover over regions to see detailed anatomical names</li>
            <li>Selected region will be automatically added to the reason field</li>
          </ul>
        </div>
        
        <div className="bg-white rounded-lg border border-gray-200">
          <HumanBodyModel
            onBodyPartClick={(bodyPart) => {
              onBodyPartSelect(bodyPart);
              onClose();
            }}
          />
        </div>

        <div className="mt-4 pt-4 border-t flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
} 