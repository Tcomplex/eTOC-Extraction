import React, { useState, useCallback, useEffect } from 'react';
import { Header } from './components/Header';
import { Loader } from './components/Loader';
import { PaperCard } from './components/PaperCard';
import { FlaskIcon, BookOpenIcon, SparklesIcon, ClipboardIcon, CheckIcon, PencilIcon, SaveIcon, MailIcon, DocumentPlusIcon } from './components/IconComponents';
import { generateResearchProfile, analyzeETocs } from './services/geminiService';
import type { Paper } from './types';

type AppStep = 'initial' | 'generating_profile' | 'profile_generated' | 'analyzing_etocs' | 'results';
type InitialMode = 'generate' | 'paste';

const App: React.FC = () => {
  const [step, setStep] = useState<AppStep>('initial');
  const [publicationHistory, setPublicationHistory] = useState<string>('');
  const [researchProfile, setResearchProfile] = useState<string>('');
  const [relevantPapers, setRelevantPapers] = useState<Paper[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [initialMode, setInitialMode] = useState<InitialMode>('generate');
  const [existingProfileInput, setExistingProfileInput] = useState<string>('');

  const researcherName = "John Schimenti";
  const institution = "Cornell University";

  const handleGenerateProfile = useCallback(async () => {
    if (!publicationHistory.trim()) return;
    setStep('generating_profile');
    setError(null);
    setIsEditingProfile(false);
    try {
      const profile = await generateResearchProfile(publicationHistory);
      setResearchProfile(profile);
      setStep('profile_generated');
    } catch (err) {
      setError(`Failed to generate profile. Please check your API key and connection. Details: ${err instanceof Error ? err.message : String(err)}`);
      setStep('initial');
    }
  }, [publicationHistory]);
  
  const handleUseExistingProfile = useCallback(() => {
    if (!existingProfileInput.trim()) return;
    setResearchProfile(existingProfileInput);
    setStep('profile_generated');
    setError(null);
  }, [existingProfileInput]);

  const handleAnalyzeFromClipboard = useCallback(async () => {
    if (!researchProfile) return;
    setError(null);
    
    try {
      let clipboardContent = '';
      
      // Prefer reading HTML from the clipboard to preserve hyperlinks.
      // This is crucial for extracting article URLs from eTOC emails.
      if (navigator.clipboard.read) {
        try {
          const clipboardItems = await navigator.clipboard.read();
          for (const item of clipboardItems) {
            if (item.types.includes('text/html')) {
              const blob = await item.getType('text/html');
              clipboardContent = await blob.text();
              break; // Stop after finding the first HTML item
            }
          }
        } catch (readErr) {
          console.warn('Could not read clipboard items using navigator.read(). This might happen if permissions are not granted. Falling back to readText().', readErr);
        }
      }
      
      // Fallback to plain text if HTML content is not available or reading it failed.
      if (!clipboardContent) {
        clipboardContent = await navigator.clipboard.readText();
      }

      if (!clipboardContent.trim()) {
        setError("Your clipboard is empty. Please copy an eTOC email's content first.");
        return;
      }
      setStep('analyzing_etocs');
      const papers = await analyzeETocs(researchProfile, clipboardContent);
      setRelevantPapers(papers);
      setStep('results');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
         setError(`Clipboard permission was denied. Please allow clipboard access in your browser settings and try again.`);
      } else {
        setError(`Failed to analyze eTOC content from clipboard. Please try again. Details: ${err instanceof Error ? err.message : String(err)}`);
      }
      setStep('profile_generated');
    }
  }, [researchProfile]);

  const handleAnalyzeNewEToc = () => {
    setRelevantPapers([]);
    setError(null);
    setStep('profile_generated');
  };

  const handleResetProfile = () => {
    setPublicationHistory('');
    setResearchProfile('');
    setRelevantPapers([]);
    setError(null);
    setIsEditingProfile(false);
    setInitialMode('generate');
    setExistingProfileInput('');
    setStep('initial');
  }

  const handleCopyProfile = useCallback(() => {
    if (researchProfile) {
      navigator.clipboard.writeText(researchProfile);
      setIsCopied(true);
    }
  }, [researchProfile]);
  
  const handleEditProfile = () => setIsEditingProfile(true);
  const handleSaveProfile = () => setIsEditingProfile(false);


  useEffect(() => {
    if (isCopied) {
      const timer = setTimeout(() => setIsCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isCopied]);

  const renderContent = () => {
    switch (step) {
      case 'generating_profile':
        return (
          <div className="text-center">
            <Loader />
            <p className="mt-4 text-lg text-gray-300">Generating your research profile...</p>
          </div>
        );
      case 'analyzing_etocs':
        return (
          <div className="text-center">
            <Loader />
            <p className="mt-4 text-lg text-gray-300">Analyzing eTOCs from clipboard...</p>
          </div>
        );
      case 'profile_generated':
        return (
          <div className="w-full space-y-8">
            <div className="p-6 border border-gray-700 rounded-lg bg-gray-800/50 backdrop-blur-sm">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-semibold text-cyan-400 flex items-center">
                        <FlaskIcon className="w-6 h-6 mr-3" />
                        {isEditingProfile ? 'Editing Research Profile' : 'Your Research Profile'}
                    </h3>
                    <div className="flex gap-2">
                        {isEditingProfile ? (
                            <button onClick={handleSaveProfile} className="flex items-center py-2 px-3 bg-cyan-600 text-white font-semibold rounded-lg hover:bg-cyan-500 transition-colors duration-300 text-sm">
                                <SaveIcon className="w-5 h-5 mr-2" />
                                Save
                            </button>
                        ) : (
                            <button onClick={handleEditProfile} className="flex items-center py-2 px-3 bg-gray-700 text-white font-semibold rounded-lg hover:bg-gray-600 transition-colors duration-300 text-sm">
                                <PencilIcon className="w-5 h-5 mr-2" />
                                Edit
                            </button>
                        )}
                        <button onClick={handleCopyProfile} disabled={isEditingProfile} className="flex items-center py-2 px-3 bg-gray-700 text-white font-semibold rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors duration-300 text-sm">
                           {isCopied ? <CheckIcon className="w-5 h-5 mr-2 text-green-400"/> : <ClipboardIcon className="w-5 h-5 mr-2" />}
                           {isCopied ? 'Copied!' : 'Copy'}
                        </button>
                        <button onClick={handleResetProfile} className="py-2 px-3 bg-red-800/70 text-white font-semibold rounded-lg hover:bg-red-700 transition-colors duration-300 text-sm">
                           Reset
                        </button>
                    </div>
                </div>
              {isEditingProfile ? (
                 <textarea
                    className="w-full h-72 p-4 bg-gray-900/50 border border-cyan-700 rounded-md text-gray-300 font-mono text-sm focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-shadow duration-300"
                    value={researchProfile}
                    onChange={(e) => setResearchProfile(e.target.value)}
                    aria-label="Edit Research Profile"
                 />
              ) : (
                <div className="text-gray-300 whitespace-pre-wrap font-mono text-sm p-4 bg-gray-900/50 rounded-md">{researchProfile}</div>
              )}
            </div>
            <div className="text-center p-8 border-2 border-dashed border-gray-600 rounded-lg">
                <h3 className="text-2xl font-bold text-white mb-3">Ready to Analyze</h3>
                <p className="text-gray-400 mb-6 max-w-lg mx-auto">
                    Go to your email client, copy the content of an eTOC email, then click the button below.
                </p>
                <button
                    onClick={handleAnalyzeFromClipboard}
                    className="w-full max-w-sm mx-auto flex items-center justify-center py-3 px-6 bg-cyan-600 text-white font-bold rounded-lg hover:bg-cyan-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 shadow-lg shadow-cyan-900/50"
                >
                    <MailIcon className="w-6 h-6 mr-3" />
                    Analyze eTOC from Clipboard
                </button>
                <p className="text-xs text-gray-500 mt-4">
                    For your security, this app reads from the clipboard instead of connecting directly to your email account.
                </p>
            </div>
          </div>
        );
      case 'results':
        return (
          <div className="w-full">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-white">Relevant Publications</h2>
              <button
                onClick={handleAnalyzeNewEToc}
                className="py-2 px-4 bg-gray-700 text-white font-semibold rounded-lg hover:bg-gray-600 transition-colors duration-300"
              >
                Analyze Another eTOC
              </button>
            </div>
            {relevantPapers.length > 0 ? (
              <div className="space-y-4">
                {relevantPapers.map((paper, index) => (
                  <PaperCard key={index} paper={paper} />
                ))}
              </div>
            ) : (
              <div className="text-center p-8 bg-gray-800 rounded-lg">
                <p className="text-gray-400">No papers relevant to your research interests were found in the provided text.</p>
              </div>
            )}
          </div>
        );
      case 'initial':
      default:
        const tabBaseStyles = "flex-1 py-3 px-4 text-center font-semibold transition-all duration-300 flex items-center justify-center gap-2";
        const activeTabStyles = "bg-gray-800/60 text-cyan-400 border-b-2 border-cyan-400";
        const inactiveTabStyles = "text-gray-400 hover:bg-gray-800/30 hover:text-white";

        return (
          <div className="text-center w-full">
            <h2 className="text-3xl font-extrabold text-white mb-3">Create Your Research Profile</h2>
            <p className="text-lg text-gray-400 mb-8 max-w-2xl mx-auto">
             Choose how you want to create your profile to start analyzing eTOCs.
            </p>

            <div className="flex justify-center mb-6 bg-gray-900/70 border border-gray-700 rounded-lg overflow-hidden max-w-lg mx-auto">
              <button onClick={() => setInitialMode('generate')} className={`${tabBaseStyles} ${initialMode === 'generate' ? activeTabStyles : inactiveTabStyles}`}>
                <BookOpenIcon className="w-5 h-5" />
                Generate New Profile
              </button>
              <button onClick={() => setInitialMode('paste')} className={`${tabBaseStyles} ${initialMode === 'paste' ? activeTabStyles : inactiveTabStyles}`}>
                <DocumentPlusIcon className="w-5 h-5" />
                Use Existing Profile
              </button>
            </div>

            {initialMode === 'generate' ? (
              <div className="w-full">
                 <p className="text-md text-gray-400 mb-4 max-w-2xl mx-auto">
                    Paste your publication history below. The assistant will analyze it to create a detailed profile of your research interests.
                 </p>
                <textarea
                  className="w-full h-80 p-4 bg-gray-900 border border-gray-700 rounded-lg text-gray-300 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-shadow duration-300"
                  placeholder="Paste your publications here (e.g., from your CV or a PubMed search)..."
                  value={publicationHistory}
                  onChange={(e) => setPublicationHistory(e.target.value)}
                />
                <button
                  onClick={handleGenerateProfile}
                  disabled={!publicationHistory.trim()}
                  className="mt-6 py-3 px-8 bg-cyan-600 text-white font-bold rounded-lg hover:bg-cyan-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 shadow-lg shadow-cyan-900/50"
                >
                  <div className="flex items-center justify-center">
                    <SparklesIcon className="w-6 h-6 mr-3" />
                    Generate My Profile
                  </div>
                </button>
              </div>
            ) : (
                <div className="w-full">
                 <p className="text-md text-gray-400 mb-4 max-w-2xl mx-auto">
                    Paste your previously saved research profile below to start analyzing immediately.
                 </p>
                <textarea
                  className="w-full h-80 p-4 bg-gray-900 border border-gray-700 rounded-lg text-gray-300 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-shadow duration-300"
                  placeholder="Paste your existing research profile here..."
                  value={existingProfileInput}
                  onChange={(e) => setExistingProfileInput(e.target.value)}
                />
                <button
                  onClick={handleUseExistingProfile}
                  disabled={!existingProfileInput.trim()}
                  className="mt-6 py-3 px-8 bg-cyan-600 text-white font-bold rounded-lg hover:bg-cyan-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 shadow-lg shadow-cyan-900/50"
                >
                  <div className="flex items-center justify-center">
                    <FlaskIcon className="w-6 h-6 mr-3" />
                    Start Analyzing
                  </div>
                </button>
              </div>
            )}
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white font-sans flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <Header researcherName={researcherName} institution={institution} />
      <main className="w-full max-w-4xl flex-grow flex flex-col justify-center items-center py-10">
        {error && (
          <div className="w-full p-4 mb-6 bg-red-900/50 border border-red-700 text-red-300 rounded-lg" role="alert">
            <p className="font-bold">An Error Occurred</p>
            <p>{error}</p>
          </div>
        )}
        {renderContent()}
      </main>
    </div>
  );
};

export default App;