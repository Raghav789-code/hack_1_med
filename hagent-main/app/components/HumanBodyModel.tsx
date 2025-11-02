import React, { useState } from 'react';

interface HumanBodyModelProps {
  onBodyPartClick: (bodyPart: string) => void;
}

const anatomicalRegions = {
  // Head and Neck regions
  cranium: 'Cranium',
  face: 'Facial Region',
  cervicalSpine: 'Cervical Spine',
  throat: 'Throat Region',
  
  // Thorax regions
  upperChest: 'Upper Thoracic Region',
  lowerChest: 'Lower Thoracic Region',
  sternum: 'Sternal Region',
  
  // Upper Extremities
  leftShoulder: 'Left Shoulder Joint',
  rightShoulder: 'Right Shoulder Joint',
  leftUpperArm: 'Left Upper Arm (Biceps/Triceps)',
  rightUpperArm: 'Right Upper Arm (Biceps/Triceps)',
  leftElbow: 'Left Elbow Joint',
  rightElbow: 'Right Elbow Joint',
  leftForearm: 'Left Forearm (Radius/Ulna)',
  rightForearm: 'Right Forearm (Radius/Ulna)',
  leftWrist: 'Left Wrist Joint',
  rightWrist: 'Right Wrist Joint',
  leftHand: 'Left Hand',
  rightHand: 'Right Hand',
  
  // Abdomen regions
  upperAbdomen: 'Upper Abdomen (Epigastric)',
  midAbdomen: 'Mid Abdomen (Umbilical)',
  lowerAbdomen: 'Lower Abdomen (Hypogastric)',
  leftFlank: 'Left Flank',
  rightFlank: 'Right Flank',
  
  // Lower Extremities
  leftHip: 'Left Hip Joint',
  rightHip: 'Right Hip Joint',
  leftThigh: 'Left Thigh (Femur)',
  rightThigh: 'Right Thigh (Femur)',
  leftKnee: 'Left Knee Joint',
  rightKnee: 'Right Knee Joint',
  leftLeg: 'Left Lower Leg (Tibia/Fibula)',
  rightLeg: 'Right Lower Leg (Tibia/Fibula)',
  leftAnkle: 'Left Ankle Joint',
  rightAnkle: 'Right Ankle Joint',
  leftFoot: 'Left Foot',
  rightFoot: 'Right Foot',
  
  // Back regions
  cervicalBack: 'Cervical Spine Region',
  upperBack: 'Upper Back (Thoracic)',
  midBack: 'Mid Back (Thoracic)',
  lowerBack: 'Lower Back (Lumbar)',
  leftScapula: 'Left Scapular Region',
  rightScapula: 'Right Scapular Region',
  sacralRegion: 'Sacral Region',
  leftGluteal: 'Left Gluteal Region',
  rightGluteal: 'Right Gluteal Region',
};

export default function HumanBodyModel({ onBodyPartClick }: HumanBodyModelProps) {
  const [view, setView] = useState<'front' | 'back'>('front');

  const toggleView = () => {
    setView(prev => prev === 'front' ? 'back' : 'front');
  };

  return (
    <div className="flex flex-col items-center">
      <button
        onClick={toggleView}
        className="mb-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
      >
        Show {view === 'front' ? 'Back' : 'Front'} View
      </button>
      
      <div className="relative w-[300px] h-[600px] mx-auto">
        {view === 'front' ? (
          // Front View
          <div className="absolute inset-0">
            {/* Head */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.face)}
              className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-24 rounded-t-full bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.face}
            >
              <div className="text-xs text-center mt-2">Face</div>
            </div>
            
            {/* Neck */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.throat)}
              className="absolute top-24 left-1/2 -translate-x-1/2 w-12 h-12 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.throat}
            />
            
            {/* Upper Chest */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.upperChest)}
              className="absolute top-36 left-1/2 -translate-x-1/2 w-48 h-24 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.upperChest}
            >
              <div className="text-xs text-center mt-2">Upper Thorax</div>
            </div>
            
            {/* Abdomen Sections */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.upperAbdomen)}
              className="absolute top-60 left-1/2 -translate-x-1/2 w-48 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.upperAbdomen}
            >
              <div className="text-xs text-center mt-2">Upper Abdomen</div>
            </div>
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.midAbdomen)}
              className="absolute top-80 left-1/2 -translate-x-1/2 w-48 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.midAbdomen}
            >
              <div className="text-xs text-center mt-2">Mid Abdomen</div>
            </div>
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.lowerAbdomen)}
              className="absolute top-[25rem] left-1/2 -translate-x-1/2 w-48 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.lowerAbdomen}
            />
            
            {/* Arms */}
            <div className="absolute top-36 left-0 space-y-2">
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftShoulder)}
                className="w-16 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
                title={anatomicalRegions.leftShoulder}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftUpperArm)}
                className="w-12 h-32 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-2"
                title={anatomicalRegions.leftUpperArm}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftForearm)}
                className="w-12 h-32 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-2"
                title={anatomicalRegions.leftForearm}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftHand)}
                className="w-14 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-1"
                title={anatomicalRegions.leftHand}
              />
            </div>
            
            {/* Right Arm - Mirror of Left */}
            <div className="absolute top-36 right-0 space-y-2">
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightShoulder)}
                className="w-16 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
                title={anatomicalRegions.rightShoulder}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightUpperArm)}
                className="w-12 h-32 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-2"
                title={anatomicalRegions.rightUpperArm}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightForearm)}
                className="w-12 h-32 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-2"
                title={anatomicalRegions.rightForearm}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightHand)}
                className="w-14 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-1"
                title={anatomicalRegions.rightHand}
              />
            </div>
            
            {/* Legs */}
            <div className="absolute top-[28rem] left-1/4 space-y-2">
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftThigh)}
                className="w-16 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
                title={anatomicalRegions.leftThigh}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftKnee)}
                className="w-16 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
                title={anatomicalRegions.leftKnee}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftLeg)}
                className="w-14 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-1"
                title={anatomicalRegions.leftLeg}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftFoot)}
                className="w-20 h-12 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors -ml-2"
                title={anatomicalRegions.leftFoot}
              />
            </div>
            
            {/* Right Leg - Mirror of Left */}
            <div className="absolute top-[28rem] right-1/4 space-y-2">
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightThigh)}
                className="w-16 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
                title={anatomicalRegions.rightThigh}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightKnee)}
                className="w-16 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
                title={anatomicalRegions.rightKnee}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightLeg)}
                className="w-14 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-1"
                title={anatomicalRegions.rightLeg}
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightFoot)}
                className="w-20 h-12 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors -ml-2"
                title={anatomicalRegions.rightFoot}
              />
            </div>
          </div>
        ) : (
          // Back View
          <div className="absolute inset-0">
            {/* Back of Head */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.cranium)}
              className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-24 rounded-t-full bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.cranium}
            >
              <div className="text-xs text-center mt-2">Cranium</div>
            </div>
            
            {/* Neck Back */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.cervicalBack)}
              className="absolute top-24 left-1/2 -translate-x-1/2 w-12 h-12 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.cervicalBack}
            />
            
            {/* Upper Back */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.upperBack)}
              className="absolute top-36 left-1/2 -translate-x-1/2 w-48 h-24 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.upperBack}
            >
              <div className="text-xs text-center mt-2">Upper Back</div>
            </div>
            
            {/* Scapular Regions */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.leftScapula)}
              className="absolute top-40 left-4 w-16 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.leftScapula}
            />
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.rightScapula)}
              className="absolute top-40 right-4 w-16 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.rightScapula}
            />
            
            {/* Mid Back */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.midBack)}
              className="absolute top-60 left-1/2 -translate-x-1/2 w-48 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.midBack}
            >
              <div className="text-xs text-center mt-2">Mid Back</div>
            </div>
            
            {/* Lower Back */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.lowerBack)}
              className="absolute top-80 left-1/2 -translate-x-1/2 w-48 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.lowerBack}
            >
              <div className="text-xs text-center mt-2">Lower Back</div>
            </div>
            
            {/* Sacral and Gluteal Region */}
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.sacralRegion)}
              className="absolute top-[25rem] left-1/2 -translate-x-1/2 w-48 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
              title={anatomicalRegions.sacralRegion}
            />
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.leftGluteal)}
              className="absolute top-[27rem] left-1/4 w-20 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
              title={anatomicalRegions.leftGluteal}
            />
            <div 
              onClick={() => onBodyPartClick(anatomicalRegions.rightGluteal)}
              className="absolute top-[27rem] right-1/4 w-20 h-20 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
              title={anatomicalRegions.rightGluteal}
            />
            
            {/* Back of Legs - Similar to front but with different naming */}
            <div className="absolute top-[32rem] left-1/4 space-y-2">
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftThigh)}
                className="w-16 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
                title="Posterior Left Thigh"
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftKnee)}
                className="w-16 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
                title="Posterior Left Knee"
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.leftLeg)}
                className="w-14 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-1"
                title="Posterior Left Lower Leg"
              />
            </div>
            
            <div className="absolute top-[32rem] right-1/4 space-y-2">
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightThigh)}
                className="w-16 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors"
                title="Posterior Right Thigh"
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightKnee)}
                className="w-16 h-16 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors rounded-full"
                title="Posterior Right Knee"
              />
              <div 
                onClick={() => onBodyPartClick(anatomicalRegions.rightLeg)}
                className="w-14 h-40 bg-blue-100 hover:bg-blue-200 cursor-pointer transition-colors ml-1"
                title="Posterior Right Lower Leg"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
} 