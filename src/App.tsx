import React, { useState, useEffect } from 'react';
import { 
  googleSignIn, 
  initAuth, 
  logout, 
  getAccessToken 
} from './lib/auth';
import { 
  EmailHeader, 
  HealthReport, 
  UserSession 
} from './types';
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend 
} from 'recharts';
import ReactMarkdown from 'react-markdown';
import { 
  Mail, 
  Sparkles, 
  AlertCircle, 
  ShieldCheck, 
  Flame, 
  Clock, 
  CheckSquare, 
  User, 
  LogOut, 
  RefreshCw, 
  ExternalLink,
  ChevronRight,
  TrendingDown,
  Inbox
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [report, setReport] = useState<HealthReport | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  
  // Interactive Checklist State: allow user to cross out items suggested by the AI
  const [completedRecs, setCompletedRecs] = useState<Record<number, boolean>>({});

  // Listen to incoming Firebase silent auth state triggers upon load
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setCurrentUser(user);
        setAccessToken(token);
        console.log("Silent session recovery successful:", user.email);
      },
      () => {
        // No session exists, user must log in or click demo
        setCurrentUser(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Standard interactive alert message if no Google Session is found during real check
  const handleRunHealthCheck = async () => {
    setErrorText(null);
    
    // If no access token exists, trigger Google Sign-In
    if (!accessToken) {
      try {
        const result = await googleSignIn();
        if (result) {
          setCurrentUser(result.user);
          setAccessToken(result.accessToken);
          setIsDemoMode(false);
          // Auto-trigger audit right after successful sign-in
          await runAudit(result.accessToken, false);
        }
      } catch (err: any) {
        console.error("Sign-in process failed:", err);
        // Display PRD Alert message: "No Active User Found"
        alert("No Active User Found");
        setErrorText("Google Sign-In was cancelled or incomplete. You can click 'Run Demo with Simulated Data' to test the app instantly!");
      }
    } else {
      setIsDemoMode(false);
      await runAudit(accessToken, false);
    }
  };

  const handleRunDemo = async () => {
    setErrorText(null);
    setIsDemoMode(true);
    await runAudit('', true);
  };

  // Perform full-stack audit pipeline
  const runAudit = async (token: string, demo: boolean) => {
    setIsLoading(true);
    setErrorText(null);
    setReport(null);
    setCompletedRecs({});

    try {
      const response = await fetch('/api/analyze-gmail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          accessToken: token,
          useMock: demo
        })
      });

      if (!response.ok) {
        const errDetails = await response.json();
        throw new Error(errDetails.error || 'Server calculation failed');
      }

      const generatedReport: HealthReport = await response.json();
      setReport(generatedReport);
    } catch (err: any) {
      console.error("Analysis thread failed:", err);
      setErrorText(err.message || 'Standard timeout extracting email headers. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logout();
      setCurrentUser(null);
      setAccessToken(null);
      setReport(null);
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const toggleRec = (index: number) => {
    setCompletedRecs(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col items-center justify-between font-sans selection:bg-blue-100">
      
      {/* Absolute top notification header */}
      <header className="w-full bg-white border-b border-slate-100 py-4 px-6 sticky top-0 z-50 shadow-xs">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-red-50 text-red-500 rounded-lg">
              <Mail className="w-6 h-6" id="mail-app-logo" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">Gmail Health Check Tool</h1>
              <p className="text-xs text-slate-500 font-mono">Status: Draft / Proposal (Q2 2026)</p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {currentUser && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="flex items-center space-x-4 bg-slate-50 p-1.5 pr-3 rounded-full border border-slate-200"
              >
                {currentUser.photoURL ? (
                  <img src={currentUser.photoURL} alt={currentUser.displayName} className="w-8 h-8 rounded-full border border-slate-300" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                    {currentUser.displayName ? currentUser.displayName[0] : 'U'}
                  </div>
                )}
                <div className="text-sm">
                  <p className="font-medium text-slate-800 max-w-[150px] truncate">{currentUser.displayName || 'Authorized Client'}</p>
                  <p className="text-xs text-slate-500 truncate max-w-[150px]">{currentUser.email}</p>
                </div>
                <button 
                  onClick={handleSignOut}
                  title="Sign Out of Session"
                  className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                  id="sign-out-btn"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Main Core Viewport Container */}
      <main className="flex-1 w-full max-w-6xl p-4 sm:p-8 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          
          {/* Landing State & Session Info (Notice Component) */}
          {!isLoading && !report && (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: -15 }}
              className="max-w-xl mx-auto w-full bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden p-6 sm:p-8"
              id="landing-card"
            >
              <div className="text-center mb-8">
                <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-semibold tracking-wider uppercase">Google Identity Audit Integration</span>
                <h2 className="text-3xl font-black tracking-tight text-slate-900 mt-3 mb-2" id="title-heading">Gmail Health Snapshot</h2>
                <p className="text-slate-500 leading-relaxed text-sm">Securely audits your most recent 1,000 email records completely in-memory to expose high-volume newsletter noise and compute AI diagnostics.</p>
              </div>

              {/* Exact PRD Notice text */}
              <div className="bg-blue-50/70 border-l-4 border-blue-500 p-4 sm:p-5 rounded-r-xl text-slate-700 text-xs sm:text-sm leading-relaxed mb-6 gap-3 flex flex-col" id="prd-notice">
                <div className="flex gap-2">
                  <AlertCircle className="w-5 h-5 text-blue-500 shrink-0" />
                  <span className="font-bold text-blue-900">Privacy Notice & Operation Rules:</span>
                </div>
                <p>
                  "Note: Thanks for landing on this page. This app is for your Gmail health check. It will access your Gmail using Google authentication features and analyze your Gmail account. It will check your most recent 1,000 emails only.
                </p>
                <p className="font-medium text-slate-900">
                  The tool doesn’t asked for your ID and Password. It fetches it from Chrome browser for credentials."
                </p>
              </div>

              {/* Session indicator row */}
              <div className="mb-6 p-4 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-3 h-3 rounded-full ${accessToken ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`}></div>
                  <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Browser Credentials State</span>
                </div>
                {accessToken ? (
                  <span className="text-xs bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full font-mono max-w-[200px] truncate" id="user-email-badge">
                    Linked: {currentUser?.email || 'Active Workspace Session'}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500 font-mono">No Active Auth Token</span>
                )}
              </div>

              {errorText && (
                <div className="bg-red-50 text-red-800 text-xs border border-red-200 p-3 rounded-xl mb-6 flex gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{errorText}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col gap-3">
                <button 
                  onClick={handleRunHealthCheck} 
                  id="check-btn" 
                  className="w-full bg-blue-600 hover:bg-blue-700 font-semibold text-white py-3.5 px-6 rounded-xl shadow-md transform hover:-translate-y-0.5 transition-all text-sm flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Run Live Health Check (Google Consent)</span>
                </button>

                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-slate-200"></div>
                  <span className="flex-shrink mx-4 text-xs font-mono uppercase tracking-widest text-slate-400">or</span>
                  <div className="flex-grow border-t border-slate-200"></div>
                </div>

                <button 
                  onClick={handleRunDemo} 
                  id="demo-btn" 
                  className="w-full bg-white hover:bg-slate-50 text-slate-700 font-semibold py-3 px-6 rounded-xl shadow-xs border border-slate-200 transition-all text-sm flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <Inbox className="w-4 h-4 text-slate-500" />
                  <span>Run Demo Mode (Immediate Offline Simulation)</span>
                </button>
              </div>

              <p className="text-center font-mono text-[10px] text-slate-400 mt-6 uppercase tracking-wider">
                Processed fully in memory. Your private headers are never stored.
              </p>
            </motion.div>
          )}

          {/* Processing State (FR-2.1) */}
          {isLoading && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center max-w-md mx-auto py-16 text-center"
              id="loader"
            >
              <div className="relative w-20 h-20 mb-8">
                {/* Visual ripple effect ring */}
                <div className="absolute inset-0 border-4 border-blue-500/20 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
                <div className="absolute inset-4 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center">
                  <Mail className="w-6 h-6 animate-pulse" />
                </div>
              </div>
              <p className="text-lg font-bold text-slate-900 tracking-tight mb-2">Analyzing Inbox Spectrum</p>
              <p className="text-slate-600 font-mono text-sm max-w-xs leading-relaxed animate-pulse">
                "Fetching and analyzing 1,000 recent emails..."
              </p>
              
              {/* Context status triggers */}
              <div className="mt-8 bg-slate-100 p-3 rounded-xl border border-slate-200/50 w-full max-w-[280px]">
                <p className="text-[11px] font-mono uppercase text-slate-400 tracking-wider">Task Step Timeline</p>
                <div className="flex flex-col items-start gap-1.5 mt-2.5 text-[11px] text-slate-500">
                  <div className="flex items-center gap-1.5 font-mono text-slate-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>1. Extracted chrome identity context</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-slate-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>2. Downloaded raw message headers</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono animate-bounce text-blue-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                    <span>3. Running Gemini diagnostic thread...</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Interactive Report Dashboard Dashboard Component (Screen 2) */}
          {!isLoading && report && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-6 w-full"
              id="report-dashboard"
            >
              
              {/* Back & Export Status Bar */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${isDemoMode || report.isMockMode ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                      {isDemoMode || report.isMockMode ? 'Simulated Sandbox Data' : 'Live Gmail Environment'}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">ID: {report.id}</span>
                  </div>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900 mt-1">
                    Inbox Diagnostics Ledger
                  </h3>
                  <p className="text-xs text-slate-500">
                    Audited: **{report.totalAudited} recent emails** &bull; Timestamp: {new Date(report.timestamp).toLocaleTimeString()}
                  </p>
                </div>
                
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <button 
                    onClick={() => {
                      setReport(null);
                      setIsDemoMode(false);
                    }}
                    className="flex-1 md:flex-none border border-slate-200 hover:bg-slate-50 font-semibold px-4 py-2 rounded-xl text-xs flex items-center justify-center space-x-1.5 cursor-pointer"
                    id="return-landing-btn"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500 animate-spin-hover" />
                    <span>Run Another Check</span>
                  </button>
                </div>
              </div>

              {report.apiWarning && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 flex gap-3 shadow-xs">
                  <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                  <div className="text-xs sm:text-sm">
                    <p className="font-bold text-amber-950 mb-0.5">Integration Advisory Notice</p>
                    <p className="leading-relaxed text-amber-905">{report.apiWarning}</p>
                  </div>
                </div>
              )}

              {/* Bento Grid Layout Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Core Numerical KPIs Card */}
                <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-6">
                  
                  {/* Overwhelming Clutter Index Chart Dial */}
                  <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col justify-between" id="clutter-score-card">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">Clutter Noise Index</h4>
                        <p className="text-[10px] text-slate-400">Ratio of marketing, digests & notifications to total counts</p>
                      </div>
                      <div className={`p-1.5 rounded-lg ${report.noiseScore > 75 ? 'bg-red-50 text-red-500' : report.noiseScore > 45 ? 'bg-amber-50 text-amber-500' : 'bg-emerald-50 text-emerald-500'}`}>
                        <Flame className="w-5 h-5" />
                      </div>
                    </div>
                    
                    <div className="my-5 flex items-center space-x-4">
                      <div className="text-4xl font-extrabold tracking-tight text-slate-950 font-mono">
                        {report.noiseScore}%
                      </div>
                      <div className="flex-1">
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all duration-1000 ${
                              report.noiseScore > 75 ? 'bg-red-500' : report.noiseScore > 45 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${report.noiseScore}%` }}
                          ></div>
                        </div>
                        <span className={`text-[10px] font-bold uppercase mt-1.5 block tracking-wider ${
                          report.noiseScore > 75 ? 'text-red-600' : report.noiseScore > 45 ? 'text-amber-600' : 'text-emerald-600'
                        }`}>
                          {report.noiseScore > 75 ? '🚨 Severely Flooded Inbox' : report.noiseScore > 45 ? '⚠️ Moderately Cluttered' : '✨ Highly Calm Workspace'}
                        </span>
                      </div>
                    </div>
                    
                    <p className="text-xs text-slate-500 leading-normal border-t border-slate-100 pt-3 mt-1.5">
                      Your inbox volume is <strong>{report.noiseScore}% automated</strong>. This suggests that the majority of digital assets taking process time are auto-generated.
                    </p>
                  </div>

                  {/* Human Interaction Productivity Index */}
                  <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col justify-between" id="human-rate-card">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">Human Dialogue Volume</h4>
                        <p className="text-[10px] text-slate-400">Ratio of true interactive peer-to-peer dialogues</p>
                      </div>
                      <div className="p-1.5 bg-emerald-50 text-emerald-500 rounded-lg">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="my-5 flex items-center space-x-4">
                      <div className="text-4xl font-extrabold tracking-tight text-slate-950 font-mono">
                        {report.humanRate}%
                      </div>
                      <div className="flex-1">
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-emerald-500 rounded-full transition-all duration-1000"
                            style={{ width: `${report.humanRate}%` }}
                          ></div>
                        </div>
                        <span className="text-[10px] font-bold uppercase mt-1.5 block tracking-wider text-emerald-600">
                          {report.humanRate > 30 ? '🔥 High Direct Engagement' : '💤 Limited Peer-to-Peer Correspondence'}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-500 leading-normal border-t border-slate-100 pt-3 mt-1.5">
                      Approximately <strong>{report.humanRate}%</strong> of your correspondence represents legitimate human communication.
                    </p>
                  </div>

                </div>

                {/* Senders Leaderboard Board Component */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 row-span-2 flex flex-col" id="senders-board">
                  <div className="mb-4">
                    <h4 className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">Top 5 Spam Contributors</h4>
                    <p className="text-[10px] text-slate-400">The core addresses generating topmost noise volume</p>
                  </div>

                  <div className="flex-1 flex flex-col justify-start space-y-4">
                    {report.topSenders.map((sender, idx) => (
                      <div key={idx} className="group p-2.5 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100">
                        <div className="flex justify-between items-center mb-1.5">
                          <div className="min-w-0 pr-2">
                            <h5 className="text-xs font-bold text-slate-900 truncate" title={sender.name}>
                              {idx + 1}. {sender.name}
                            </h5>
                            <p className="text-[10px] text-slate-400 font-mono truncate">{sender.address}</p>
                          </div>
                          <span className="text-xs font-bold text-slate-700 font-mono whitespace-nowrap bg-slate-100 px-2 py-0.5 rounded">
                            {sender.count} mails
                          </span>
                        </div>
                        
                        <div className="w-full">
                          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-blue-500 rounded-full group-hover:bg-blue-600 transition-all duration-700" 
                              style={{ width: `${sender.percentage}%` }}
                            ></div>
                          </div>
                          <span className="text-[9px] font-mono text-slate-400 mt-1 block tracking-wider">
                            Accounts for {sender.percentage}% of scanned traffic
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Immediate Unsubscribe Alert List */}
                  {report.unsubscribeSuggestions.length > 0 && (
                    <div className="mt-4 bg-red-50 border border-red-100 p-3.5 rounded-xl">
                      <h5 className="text-xs font-bold text-red-900 flex items-center gap-1.5 mb-1.5">
                        <TrendingDown className="w-4 h-4 text-red-500" />
                        <span>Recommended Decongestions</span>
                      </h5>
                      <p className="text-[9px] text-red-800 leading-normal mb-3">
                        These automated entities have exceptionally high noise-to-value yields. Safely unsubscribing will cut inbox traffic dramatically:
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {report.unsubscribeSuggestions.map((email, idx) => (
                          <div key={idx} className="flex justify-between items-center bg-white p-1.5 px-2.5 rounded border border-red-100 text-[10px]">
                            <span className="font-mono truncate text-slate-700 max-w-[150px]">{email}</span>
                            <a 
                              href={`https://mail.google.com/mail/u/0/#search/from%3A${encodeURIComponent(email)}+unsubscribe`}
                              target="_blank" 
                              rel="noreferrer"
                              className="text-red-600 font-bold hover:underline flex items-center gap-0.5"
                            >
                              <span>Clean</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Categories Spectrum Pie Chart Card */}
                <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col justify-between md:col-span-2" id="distribution-chart-card">
                  <div>
                    <h4 className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">Audit Classification Spectrum</h4>
                    <p className="text-[10px] text-slate-400">Categorical breakdown representing email nature</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    
                    {/* Visual Pie Donut inside Recharts */}
                    <div className="h-[200px] flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={report.categories}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={75}
                            paddingAngle={4}
                            dataKey="count"
                          >
                            {report.categories.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip 
                            formatter={(value: any) => [`${value} Mails`, 'Count']} 
                            contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontFamily: 'monospace', fontSize: '11px' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Numeric breakdown legend list */}
                    <div className="flex flex-col space-y-2">
                      {report.categories.map((cat, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2 rounded-xl border border-slate-50 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }}></span>
                            <span className="text-xs font-semibold text-slate-700 truncate">{cat.name}</span>
                          </div>
                          <div className="text-right whitespace-nowrap">
                            <span className="text-xs font-bold text-slate-900 font-mono">{cat.count}</span>
                            <span className="text-[10px] text-slate-400 ml-1.5 font-mono">{cat.percentage}%</span>
                          </div>
                        </div>
                      ))}
                    </div>

                  </div>
                </div>

              </div>

              {/* Comprehensive Timelines & Diagnostics Row */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6">

                {/* Detailed Executive markdown report (Gemini content output) */}
                <div className="md:col-span-3 bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col justify-between" id="report-md-summary">
                  <div className="mb-4 flex items-center gap-2">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-lg shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">Cognitive AI Synthesis</h4>
                      <p className="text-[10px] text-slate-400">Gemini model output examining email productivity hazards</p>
                    </div>
                  </div>

                  {/* Markdown text body */}
                  <div className="prose prose-slate bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200/50 text-slate-700 text-xs sm:text-sm leading-relaxed max-w-none flex-1 overflow-auto max-h-[380px] markdown-body shadow-inner">
                    <ReactMarkdown>{report.executiveSummary}</ReactMarkdown>
                  </div>
                </div>

                {/* Operational Task Recommendations Checklist & Timing Chart */}
                <div className="md:col-span-2 flex flex-col gap-6">
                  
                  {/* Actionable Gemini Recommendations Card */}
                  <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex-1 flex flex-col" id="action-recs">
                    <div className="mb-4">
                      <h4 className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">PM Custom Corrective Checklist</h4>
                      <p className="text-[10px] text-slate-400 font-mono">Suggested operational strategies</p>
                    </div>

                    <div className="flex-1 flex flex-col space-y-3 justify-center">
                      {report.recommendations.map((rec, index) => (
                        <div 
                          key={index} 
                          onClick={() => toggleRec(index)}
                          className={`group p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                            completedRecs[index] 
                              ? 'bg-emerald-50/50 border-emerald-100 text-slate-500' 
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                          }`}
                        >
                          <button className="shrink-0 mt-0.5" id={`rec-check-${index}`}>
                            <CheckSquare 
                              className={`w-5 h-5 transition-all ${
                                completedRecs[index] 
                                  ? 'text-emerald-600 fill-emerald-100' 
                                  : 'text-slate-400 group-hover:text-slate-600'
                              }`} 
                            />
                          </button>
                          
                          <div className="min-w-0 flex-1">
                            <p className={`text-xs leading-normal font-medium ${completedRecs[index] ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                              {rec}
                            </p>
                          </div>
                          
                          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${completedRecs[index] ? 'text-slate-300' : 'text-slate-400 group-hover:translate-x-0.5'}`} />
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
                      <span>Tasks Done</span>
                      <span className="font-bold text-slate-700 font-mono">
                        {Object.values(completedRecs).filter(Boolean).length} of {report.recommendations.length}
                      </span>
                    </div>
                  </div>

                  {/* Hourly activity patterns */}
                  {report.hourlyDistribution.length > 0 && (
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col" id="timing-chart-card">
                      <div className="mb-3">
                        <h4 className="text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">Hourly Traffic Load Timeline</h4>
                        <p className="text-[10px] text-slate-400">Inbox arrival volume distribution per-hour</p>
                      </div>

                      <div className="h-[120px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={report.hourlyDistribution.slice(8, 22)}> {/* focus on active daylight hours */}
                            <XAxis dataKey="label" stroke="#94a3b8" fontSize={9} tickLine={false} />
                            <Tooltip contentStyle={{ fontSize: '10px', borderRadius: '4px' }} formatter={(val: any) => [`${val} Mails`, 'Volume']} />
                            <Bar dataKey="count" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                </div>

              </div>

            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Global PM Portfolio Footer (FR-4.1) */}
      <footer className="w-full bg-white border-t border-slate-200/80 py-6 px-6 mt-12 shadow-inner text-center" id="custom-pm-footer">
        <div className="max-w-2xl mx-auto flex flex-col items-center justify-center space-y-2">
          
          <p className="text-sm text-slate-600 leading-relaxed font-semibold">
            Created by: <span className="text-slate-900 border-b border-slate-400 pb-0.5">Sarang Gurao</span> - <span className="text-blue-600 font-bold uppercase tracking-wider text-xs">AI Product Manager</span>
          </p>
          
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <span>Operational snapshots backed by</span>
            <span className="bg-blue-50 text-blue-600 font-bold px-1.5 py-0.5 rounded text-[10px] font-mono">Gemini 3.5 Flash</span>
            <span>&</span>
            <span className="bg-purple-50 text-purple-600 font-bold px-1.5 py-0.5 rounded text-[10px] font-mono">Firebase Auth</span>
          </p>

          <div className="pt-3">
            <a 
              href="https://linkedin.com/in/sarang-gurao/" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="inline-flex items-center space-x-1.5 bg-[#0a66c2] hover:bg-[#004182] font-semibold text-white py-1.5 px-4 rounded-full text-xs shadow-xs transition-colors cursor-pointer"
              id="linkedin-hyperlink"
            >
              <span>Connect on LinkedIn</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

        </div>
      </footer>

    </div>
  );
}
