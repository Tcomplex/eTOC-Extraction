
import React from 'react';
import { BeakerIcon } from './IconComponents';

interface HeaderProps {
    researcherName: string;
    institution: string;
}

export const Header: React.FC<HeaderProps> = ({ researcherName, institution }) => {
  return (
    <header className="w-full max-w-4xl text-center border-b-2 border-gray-700 pb-4 mb-6">
        <div className="flex items-center justify-center text-3xl font-bold text-white mb-2">
            <BeakerIcon className="w-8 h-8 mr-3 text-cyan-400"/>
            <h1>eTOC Research Assistant</h1>
        </div>
      <p className="text-md text-gray-400">
        For: <span className="font-semibold text-gray-300">{researcherName}</span> | {institution}
      </p>
    </header>
  );
};
