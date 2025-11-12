
import React from 'react';
import type { Paper } from '../types';
import { DNALicon, LinkIcon } from './IconComponents';

interface PaperCardProps {
  paper: Paper;
}

export const PaperCard: React.FC<PaperCardProps> = ({ paper }) => {
  return (
    <div className="bg-gray-800/70 border border-gray-700 rounded-lg p-5 shadow-lg transition-transform duration-300 hover:scale-[1.02] hover:border-cyan-600 backdrop-blur-sm">
      <h3 className="text-xl font-bold text-cyan-300">{paper.title}</h3>
      <p className="text-sm text-gray-400 mt-1 italic">{paper.authors}</p>
      
      <div className="flex justify-between items-center mt-2">
        <p className="text-md font-semibold text-gray-300">{paper.journal}</p>
        <div className="flex items-center gap-4">
          {paper.url && (
            <a
              href={paper.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center text-sm font-medium text-cyan-400 hover:text-cyan-300 hover:underline transition-colors"
            >
              <LinkIcon className="w-4 h-4 mr-1.5" />
              View Article
            </a>
          )}
          {paper.doi && (
            <a
              href={`https://doi.org/${paper.doi}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-gray-500 hover:text-gray-400 hover:underline transition-colors"
            >
              DOI: {paper.doi}
            </a>
          )}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-700 flex items-start">
        <DNALicon className="w-5 h-5 mr-3 mt-1 text-cyan-400 flex-shrink-0" />
        <div>
          <h4 className="font-semibold text-gray-200">Relevance:</h4>
          <p className="text-gray-300">{paper.relevance}</p>
        </div>
      </div>
    </div>
  );
};
