
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { Loader } from './components/Loader';
import { PaperCard } from './components/PaperCard';
import { FlaskIcon, BookOpenIcon, SparklesIcon, ClipboardIcon, CheckIcon, PencilIcon, SaveIcon, MailIcon, DocumentPlusIcon, BookmarkIcon, TrashIcon, LoadIcon, FolderOpenIcon } from './components/IconComponents';
import { generateResearchProfile, analyzeETocs } from './services/geminiService';
// @ts-ignore
import { extractRawText } from 'mammoth';
import type { Paper, SavedProfile } from './types';

type AppStep = 'initial' | 'generating_profile' | 'profile_generated' | 'analyzing_etocs' | 'results';
type InitialMode = 'generate' | 'paste';

const PROFILES_STORAGE_KEY = 'etoc-research-profiles';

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
  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>([]);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);


  const researcherName = "John Schimenti";
  const institution = "Cornell University";

  useEffect(() => {
    try {
      const storedProfiles = localStorage.getItem(PROFILES_STORAGE_KEY);
      if (storedProfiles) {
        setSavedProfiles(JSON.parse(storedProfiles));
      }
    } catch (error) {
      console.error("Failed to load profiles from localStorage", error);
      // Non-critical error, don't show to user
    }
  }, []);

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
      
      if (navigator.clipboard.read) {
        try {
          const clipboardItems = await navigator.clipboard.read();
          for (const item of clipboardItems) {
            if (item.types.includes('text/html')) {
              const blob = await item.getType('text/html');
              clipboardContent = await blob.text();
              break;
            }
          }
        } catch (readErr) {
          console.warn('Could not read clipboard items using navigator.read(). This might happen if permissions are not granted. Falling back to readText().', readErr);
        }
      }
      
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
  const handleSaveEdit = () => setIsEditingProfile(false);

  const handleSaveProfileToDisk = useCallback(async () => {
    if (!researchProfile) return;
    setIsSaving(true);

    try {
        // @ts-ignore - showSaveFilePicker is not yet in all standard TS libs
        if (window.showSaveFilePicker) {
            // @ts-ignore
            const handle = await window.showSaveFilePicker({
                suggestedName: 'research-profile.json',
                types: [
                    {
                        description: 'JSON Research Profile',
                        accept: { 'application/json': ['.json'] },
                    },
                    {
                        description: 'Text File',
                        accept: { 'text/plain': ['.txt'] },
                    },
                ],
            });
            const writable = await handle.createWritable();
            
            if (handle.name.endsWith('.txt')) {
                await writable.write(researchProfile);
            } else {
                const profileData: SavedProfile = {
                    id: Date.now().toString(),
                    name: "Research Profile", 
                    profile: researchProfile,
                    createdAt: new Date().toISOString(),
                };
                const jsonString = JSON.stringify(profileData, null, 2);
                await writable.write(jsonString);
            }
            
            await writable.close();
        } else {
            // Fallback for browsers that don't support File System Access API
            const profileData: SavedProfile = {
                id: Date.now().toString(),
                name: "Research Profile", 
                profile: researchProfile,
                createdAt: new Date().toISOString(),
            };
            const jsonString = JSON.stringify(profileData, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'research-profile.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
        setSaveSuccessMessage("Profile saved to disk!");
    } catch (err: any) {
        if (err.name !== 'AbortError') {
            console.error(err);
            setError("Failed to save profile to disk.");
        }
    } finally {
        setIsSaving(false);
    }
  }, [researchProfile]);

  const handleLoadFromFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
        let profileText = "";
        
        if (file.name.toLowerCase().endsWith('.docx')) {
            try {
                const arrayBuffer = await file.arrayBuffer();
                const result = await extractRawText({ arrayBuffer });
                profileText = result.value;
                if (!profileText) {
                     throw new Error("No text found in DOCX file.");
                }
            } catch (e) {
                console.error("Error processing DOCX:", e);
                throw new Error("Failed to read .docx file. Ensure it is a valid Word document.");
            }
        } else {
            // Handle text-based formats (.json, .txt)
            const text = await file.text();
            try {
                const data = JSON.parse(text);
                
                // Support both raw string (legacy/manual) and SavedProfile object
                if (typeof data === 'object' && data.profile) {
                    profileText = data.profile;
                } else if (typeof data === 'string') {
                    profileText = data;
                } else {
                    // Fallback: if it's JSON but not our schema, it might just be text that happens to be valid JSON
                    // or a different JSON structure. For safety, if the user selected a .txt file, we can trust the text.
                    // If .json, we might want to be stricter, but let's assume raw text if schema doesn't match.
                    profileText = text;
                }
            } catch (err) {
                // If parsing fails, treat as raw text (e.g. for .txt files)
                profileText = text;
            }
        }

        if (!profileText || !profileText.trim()) {
             throw new Error("The file appears to be empty.");
        }
        
        setResearchProfile(profileText);
        setStep('profile_generated');
        setError(null);
    } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load profile. The file might be corrupted or invalid.");
    } finally {
        // Reset input value so the same file can be selected again if needed
        event.target.value = '';
    }
  };

  const handleLoadProfile = useCallback((profileToLoad: SavedProfile) => {
    setResearchProfile(profileToLoad.profile);
    setStep('profile_generated');
    setError(null);
  }, []);

  const handleDeleteProfile = useCallback((profileId: string) => {
    if (window.confirm("Are you sure you want to delete this profile from browser history?")) {
      const updatedProfiles = savedProfiles.filter(p => p.id !== profileId);
      setSavedProfiles(updatedProfiles);
      localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(updatedProfiles));
    }
  }, [savedProfiles]);

  useEffect(() => {
    if (isCopied) {
      const timer = setTimeout(() => setIsCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isCopied]);

  useEffect(() => {
    if (saveSuccessMessage) {
      const timer = setTimeout(() => setSaveSuccessMessage(''), 3000);
      return () => clearTimeout(timer);
    }
  }, [saveSuccessMessage]);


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
                <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                    <h3 className="text-xl font-semibold text-cyan-400 flex items-center">
                        <FlaskIcon className="w-6 h-6 mr-3" />
                        {isEditingProfile ? 'Editing Research Profile' : 'Your Research Profile'}
                    </h3>
                    <div className="flex gap-2 items-center">
                       {saveSuccessMessage && <span className="text-green-400 text-sm italic mr-2 transition-opacity duration-300">{saveSuccessMessage}</span>}
                        {isEditingProfile ? (
                            <button onClick={handleSaveEdit} className="flex items-center py-2 px-3 bg-cyan-600 text-white font-semibold rounded-lg hover:bg-cyan-500 transition-colors duration-300 text-sm">
                                <CheckIcon className="w-5 h-5 mr-2" />
                                Done
                            </button>
                        ) : (
                            <button onClick={handleEditProfile} className="flex items-center py-2 px-3 bg-gray-700 text-white font-semibold rounded-lg hover:bg-gray-600 transition-colors duration-300 text-sm">
                                <PencilIcon className="w-5 h-5 mr-2" />
                                Edit
                            </button>
                        )}
                         <button onClick={handleSaveProfileToDisk} disabled={isEditingProfile || isSaving} className="flex items-center py-2 px-3 bg-gray-700 text-white font-semibold rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors duration-300 text-sm">
                            {isSaving ? (
                                <svg className="animate-spin h-5 w-5 mr-2 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            ) : (
                                <SaveIcon className="w-5 h-5 mr-2" />
                            )}
                            {isSaving ? 'Saving...' : 'Save to Disk'}
                        </button>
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
                <FolderOpenIcon className="w-5 h-5" />
                Load / Existing Profile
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
                   <div className="mb-10 p-8 bg-gray-800/30 border border-gray-700 rounded-xl">
                        <h3 className="text-xl font-semibold text-white mb-4">Load Profile from File</h3>
                        <p className="text-gray-400 mb-6">Select a saved research profile (.json, .txt, .docx) from your computer.</p>
                        <button 
                            onClick={handleLoadFromFileClick}
                            className="inline-flex items-center py-4 px-8 bg-cyan-700 text-white font-bold rounded-xl hover:bg-cyan-600 transition-all duration-300 shadow-lg transform hover:scale-105 group"
                        >
                            <FolderOpenIcon className="w-8 h-8 mr-3 group-hover:text-cyan-200 transition-colors" />
                            <div className="text-left">
                                <div className="text-lg">Browse Files...</div>
                            </div>
                        </button>
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            onChange={handleFileChange} 
                            className="hidden" 
                            accept=".json,.txt,.docx" 
                        />
                   </div>

                   {savedProfiles.length > 0 && (
                    <div className="mb-8">
                        <h3 className="text-lg font-semibold text-gray-400 mb-4 text-left border-b border-gray-700 pb-2">Recently Used in Browser</h3>
                        <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                        {savedProfiles.map(p => (
                            <div key={p.id} className="bg-gray-800/50 p-3 rounded-lg border border-gray-700 flex justify-between items-center text-left hover:border-cyan-600 transition-colors">
                            <div>
                                <p className="font-semibold text-cyan-400">{p.name}</p>
                                <p className="text-xs text-gray-400">Saved: {new Date(p.createdAt).toLocaleString()}</p>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => handleLoadProfile(p)} className="flex items-center py-2 px-3 bg-cyan-700 text-white font-semibold rounded-lg hover:bg-cyan-600 transition-colors duration-300 text-sm">
                                <LoadIcon className="w-4 h-4 mr-2" /> Load
                                </button>
                                <button onClick={() => handleDeleteProfile(p.id)} className="flex items-center py-2 px-3 bg-red-900/50 text-red-200 font-semibold rounded-lg hover:bg-red-900/80 transition-colors duration-300 text-sm">
                                <TrashIcon className="w-4 h-4" />
                                </button>
                            </div>
                            </div>
                        ))}
                        </div>
                    </div>
                  )}

                 <h3 className="text-lg font-semibold text-gray-400 mb-2 text-left border-b border-gray-700 pb-2">Or Paste Manually</h3>
                <textarea
                  className="w-full h-32 p-4 bg-gray-900 border border-gray-700 rounded-lg text-gray-300 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-shadow duration-300 mb-4"
                  placeholder="Paste your existing research profile text here..."
                  value={existingProfileInput}
                  onChange={(e) => setExistingProfileInput(e.target.value)}
                />
                <button
                  onClick={handleUseExistingProfile}
                  disabled={!existingProfileInput.trim()}
                  className="w-full py-3 px-8 bg-gray-700 text-white font-bold rounded-lg hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed transition-all duration-300"
                >
                  Start Analyzing with Pasted Profile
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
