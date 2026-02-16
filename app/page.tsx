'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { getSchedule, pauseSchedule, resumeSchedule, cronToHuman } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { HiArrowTrendingUp, HiArrowTrendingDown, HiClock, HiEnvelope, HiCog6Tooth, HiChevronDown, HiChevronUp, HiPlay, HiPause, HiCheck, HiXMark, HiSignal } from 'react-icons/hi2'
import { FiLoader, FiActivity, FiMail, FiSearch, FiSend } from 'react-icons/fi'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MANAGER_AGENT_ID = '6992fa0b7de788c806d64d46'
const STOCK_RESEARCH_AGENT_ID = '6992f9e4716ed6bba2acc923'
const EMAIL_DELIVERY_AGENT_ID = '6992f9fcf3c36383a7038944'
const SCHEDULE_ID = '6992fa10399dfadeac3773dc'
const CRON_EXPRESSION = '*/10 * * * *'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface AnalysisData {
  current_price: string
  price_change: string
  percentage_change: string
  market_status: string
  timestamp: string
  email_sent: string
  recipient: string
  status: string
}

interface AnalysisEntry extends AnalysisData {
  id: string
  runTimestamp: string
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseAgentResponse(result: any): AnalysisData {
  let data = result?.response?.result

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch (e) {
      /* keep as-is */
    }
  }

  if (data?.result && typeof data.result === 'object') {
    data = data.result
  }

  if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
    const msg = result?.response?.message
    if (typeof msg === 'string') {
      try {
        data = JSON.parse(msg)
      } catch (e) {
        /* not JSON */
      }
    }
  }

  return {
    current_price: data?.current_price || data?.price || '',
    price_change: data?.price_change || data?.change || '',
    percentage_change: data?.percentage_change || data?.percent_change || '',
    market_status: data?.market_status || '',
    timestamp: data?.timestamp || new Date().toISOString(),
    email_sent: data?.email_sent || 'false',
    recipient: data?.recipient || '',
    status: data?.status || '',
  }
}

function isPositive(value: string): boolean {
  if (!value || value === '-') return false
  const cleaned = value.replace(/[^-+\d.]/g, '')
  return !cleaned.startsWith('-') && parseFloat(cleaned) > 0
}

function isNegative(value: string): boolean {
  if (!value || value === '-') return false
  const cleaned = value.replace(/[^-+\d.]/g, '')
  return cleaned.startsWith('-') || parseFloat(cleaned) < 0
}

function formatTimestamp(ts: string): string {
  if (!ts) return '--:--:--'
  try {
    const date = new Date(ts)
    if (isNaN(date.getTime())) return ts
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  } catch {
    return ts
  }
}

function formatDateShort(ts: string): string {
  if (!ts) return '--'
  try {
    const date = new Date(ts)
    if (isNaN(date.getTime())) return ts
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }) + ' ' + date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  } catch {
    return ts
  }
}

function generateSampleData(): { latest: AnalysisData; history: AnalysisEntry[] } {
  const now = new Date()
  const latest: AnalysisData = {
    current_price: '$425.30',
    price_change: '+$2.45',
    percentage_change: '+0.58%',
    market_status: 'Open',
    timestamp: now.toISOString(),
    email_sent: 'true',
    recipient: 'analyst@example.com',
    status: 'success',
  }

  const history: AnalysisEntry[] = [
    {
      ...latest,
      id: 'sample-1',
      runTimestamp: now.toISOString(),
    },
    {
      current_price: '$422.85',
      price_change: '-$1.20',
      percentage_change: '-0.28%',
      market_status: 'Open',
      timestamp: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
      email_sent: 'true',
      recipient: 'analyst@example.com',
      status: 'success',
      id: 'sample-2',
      runTimestamp: new Date(now.getTime() - 10 * 60 * 1000).toISOString(),
    },
    {
      current_price: '$424.05',
      price_change: '+$0.90',
      percentage_change: '+0.21%',
      market_status: 'Open',
      timestamp: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
      email_sent: 'false',
      recipient: 'analyst@example.com',
      status: 'failed',
      id: 'sample-3',
      runTimestamp: new Date(now.getTime() - 20 * 60 * 1000).toISOString(),
    },
    {
      current_price: '$423.15',
      price_change: '-$0.55',
      percentage_change: '-0.13%',
      market_status: 'Open',
      timestamp: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
      email_sent: 'true',
      recipient: 'analyst@example.com',
      status: 'success',
      id: 'sample-4',
      runTimestamp: new Date(now.getTime() - 30 * 60 * 1000).toISOString(),
    },
    {
      current_price: '$423.70',
      price_change: '+$1.10',
      percentage_change: '+0.26%',
      market_status: 'Open',
      timestamp: new Date(now.getTime() - 40 * 60 * 1000).toISOString(),
      email_sent: 'true',
      recipient: 'analyst@example.com',
      status: 'success',
      id: 'sample-5',
      runTimestamp: new Date(now.getTime() - 40 * 60 * 1000).toISOString(),
    },
  ]

  return { latest, history }
}

// ---------------------------------------------------------------------------
// Sub-components (defined inline, no export)
// ---------------------------------------------------------------------------

function PriceDisplay({ analysis }: { analysis: AnalysisData | null }) {
  if (!analysis) {
    return (
      <div className="flex flex-col items-center justify-center py-10">
        <FiActivity className="w-12 h-12 text-muted-foreground mb-4" />
        <p className="text-muted-foreground text-sm text-center max-w-xs">No analysis yet. Configure your email and click Run Now to start monitoring MSFT stock.</p>
      </div>
    )
  }

  const positive = isPositive(analysis.percentage_change)
  const negative = isNegative(analysis.percentage_change)
  const directionColor = positive ? 'text-[hsl(160,70%,45%)]' : negative ? 'text-destructive' : 'text-foreground'

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-4 flex-wrap">
        <span className="text-5xl font-semibold tracking-tight text-foreground">{analysis.current_price || '--'}</span>
        <div className={`flex items-center gap-2 text-xl font-medium ${directionColor}`}>
          {positive && <HiArrowTrendingUp className="w-6 h-6" />}
          {negative && <HiArrowTrendingDown className="w-6 h-6" />}
          <span>{analysis.price_change || '--'}</span>
          <span className="text-base">({analysis.percentage_change || '--'})</span>
        </div>
      </div>
      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className={`inline-block w-2 h-2 rounded-full ${analysis.market_status?.toLowerCase() === 'open' ? 'bg-[hsl(160,70%,45%)]' : 'bg-muted-foreground'}`} />
          <span>Market: {analysis.market_status || '--'}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <HiClock className="w-3.5 h-3.5" />
          <span>Last Update: {formatTimestamp(analysis.timestamp)}</span>
        </div>
        {analysis.email_sent === 'true' && (
          <div className="flex items-center gap-1.5 text-[hsl(160,70%,45%)]">
            <HiEnvelope className="w-3.5 h-3.5" />
            <span>Email sent to {analysis.recipient || 'recipient'}</span>
          </div>
        )}
        {analysis.status && (
          <Badge variant={analysis.status === 'success' ? 'default' : 'destructive'} className="text-xs rounded-sm">{analysis.status}</Badge>
        )}
      </div>
    </div>
  )
}

function HistoryRow({ entry }: { entry: AnalysisEntry }) {
  const positive = isPositive(entry.percentage_change)
  const negative = isNegative(entry.percentage_change)
  const directionColor = positive ? 'text-[hsl(160,70%,45%)]' : negative ? 'text-destructive' : 'text-foreground'
  const emailSent = entry.email_sent === 'true'

  return (
    <div className="flex items-center justify-between py-2.5 px-3 border-b border-border last:border-b-0 hover:bg-secondary/50 transition-colors">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span className="text-xs text-muted-foreground font-mono w-16 flex-shrink-0">{formatTimestamp(entry.runTimestamp)}</span>
        <span className="font-medium text-sm text-foreground w-20 flex-shrink-0">{entry.current_price || '--'}</span>
        <span className={`text-sm font-medium w-20 flex-shrink-0 ${directionColor}`}>{entry.price_change || '--'}</span>
        <span className={`text-sm w-20 flex-shrink-0 ${directionColor}`}>({entry.percentage_change || '--'})</span>
      </div>
      <div className="flex-shrink-0">
        {emailSent ? (
          <Badge className="bg-[hsl(160,70%,45%)]/15 text-[hsl(160,70%,45%)] border-[hsl(160,70%,45%)]/30 rounded-sm text-xs gap-1" variant="outline">
            <HiCheck className="w-3 h-3" />
            Sent
          </Badge>
        ) : (
          <Badge className="bg-destructive/15 text-destructive border-destructive/30 rounded-sm text-xs gap-1" variant="outline">
            <HiXMark className="w-3 h-3" />
            Failed
          </Badge>
        )}
      </div>
    </div>
  )
}

function AgentInfoCard({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    {
      id: MANAGER_AGENT_ID,
      name: 'Stock Analysis Coordinator',
      role: 'Manager -- orchestrates sub-agents',
    },
    {
      id: STOCK_RESEARCH_AGENT_ID,
      name: 'Stock Research Agent',
      role: 'Fetches live MSFT stock data',
    },
    {
      id: EMAIL_DELIVERY_AGENT_ID,
      name: 'Email Delivery Agent',
      role: 'Sends analysis via Gmail',
    },
  ]

  return (
    <Card className="border border-border rounded-sm">
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Agent Pipeline</CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className="space-y-1.5">
          {agents.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2 text-xs">
              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-[hsl(160,70%,45%)] animate-pulse' : 'bg-muted-foreground/40'}`} />
              <span className={`font-medium ${activeAgentId === agent.id ? 'text-foreground' : 'text-muted-foreground'}`}>{agent.name}</span>
              <span className="text-muted-foreground/60 hidden sm:inline">-- {agent.role}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function Page() {
  // Core state
  const [recipientEmail, setRecipientEmail] = useState('')
  const [emailInput, setEmailInput] = useState('')
  const [analysisHistory, setAnalysisHistory] = useState<AnalysisEntry[]>([])
  const [latestAnalysis, setLatestAnalysis] = useState<AnalysisData | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [scheduleActive, setScheduleActive] = useState<boolean | null>(null)
  const [nextRunTime, setNextRunTime] = useState<string>('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [emailSaved, setEmailSaved] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [scheduleToggling, setScheduleToggling] = useState(false)
  const [sampleMode, setSampleMode] = useState(false)
  const [countdown, setCountdown] = useState('--:--')
  const [mounted, setMounted] = useState(false)

  // Refs
  const statusTimerRef = useRef<NodeJS.Timeout | null>(null)

  // ---------------------------------------------------------------------------
  // Mount: load persisted data + fetch schedule
  // ---------------------------------------------------------------------------

  useEffect(() => {
    setMounted(true)

    const savedEmail = localStorage.getItem('msft_recipient_email')
    if (savedEmail) {
      setRecipientEmail(savedEmail)
      setEmailInput(savedEmail)
      setEmailSaved(true)
    }

    const savedHistory = localStorage.getItem('msft_analysis_history')
    if (savedHistory) {
      try {
        const parsed = JSON.parse(savedHistory)
        if (Array.isArray(parsed)) {
          setAnalysisHistory(parsed)
          if (parsed.length > 0) {
            setLatestAnalysis(parsed[0])
          }
        }
      } catch (e) {
        /* ignore parse error */
      }
    }

    const fetchScheduleData = async () => {
      try {
        const result = await getSchedule(SCHEDULE_ID)
        if (result.success && result.schedule) {
          setScheduleActive(result.schedule.is_active)
          if (result.schedule.next_run_time) {
            setNextRunTime(result.schedule.next_run_time)
          }
        }
      } catch (e) {
        console.error('Failed to fetch schedule', e)
      }
    }
    fetchScheduleData()
  }, [])

  // ---------------------------------------------------------------------------
  // Persist history to localStorage
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (mounted && !sampleMode) {
      localStorage.setItem('msft_analysis_history', JSON.stringify(analysisHistory))
    }
  }, [analysisHistory, mounted, sampleMode])

  // ---------------------------------------------------------------------------
  // Status message auto-dismiss
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (statusMessage) {
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current)
      }
      statusTimerRef.current = setTimeout(() => setStatusMessage(''), 5000)
      return () => {
        if (statusTimerRef.current) {
          clearTimeout(statusTimerRef.current)
        }
      }
    }
  }, [statusMessage])

  // ---------------------------------------------------------------------------
  // Countdown timer
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!nextRunTime || scheduleActive === false) {
      setCountdown(scheduleActive === false ? 'Paused' : '--:--')
      return
    }

    const timer = setInterval(() => {
      const now = new Date().getTime()
      const target = new Date(nextRunTime).getTime()
      const diff = target - now

      if (diff <= 0) {
        setCountdown('Running...')
        return
      }

      const minutes = Math.floor(diff / 60000)
      const seconds = Math.floor((diff % 60000) / 1000)
      setCountdown(`${minutes}m ${seconds}s`)
    }, 1000)

    return () => clearInterval(timer)
  }, [nextRunTime, scheduleActive])

  // ---------------------------------------------------------------------------
  // Sample mode toggle
  // ---------------------------------------------------------------------------

  const realHistoryRef = useRef<AnalysisEntry[]>([])
  const realLatestRef = useRef<AnalysisData | null>(null)

  const handleSampleToggle = useCallback((checked: boolean) => {
    if (checked) {
      realHistoryRef.current = analysisHistory
      realLatestRef.current = latestAnalysis
      const sample = generateSampleData()
      setLatestAnalysis(sample.latest)
      setAnalysisHistory(sample.history)
    } else {
      setLatestAnalysis(realLatestRef.current)
      setAnalysisHistory(realHistoryRef.current)
    }
    setSampleMode(checked)
  }, [analysisHistory, latestAnalysis])

  // ---------------------------------------------------------------------------
  // Email save
  // ---------------------------------------------------------------------------

  const handleSaveEmail = useCallback(() => {
    const trimmed = emailInput.trim()
    if (!trimmed) {
      setStatusMessage('Please enter a valid email address.')
      return
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(trimmed)) {
      setStatusMessage('Please enter a valid email address.')
      return
    }
    setRecipientEmail(trimmed)
    localStorage.setItem('msft_recipient_email', trimmed)
    setEmailSaved(true)
    setStatusMessage('Recipient email saved successfully.')
  }, [emailInput])

  // ---------------------------------------------------------------------------
  // Run analysis
  // ---------------------------------------------------------------------------

  const handleRunNow = useCallback(async () => {
    if (sampleMode) return

    if (!recipientEmail) {
      setStatusMessage('Please configure your recipient email first.')
      setSettingsOpen(true)
      return
    }

    setIsRunning(true)
    setActiveAgentId(MANAGER_AGENT_ID)
    setStatusMessage('Running stock analysis...')

    try {
      const result = await callAIAgent(
        `Run the MSFT stock analysis workflow and send the report to ${recipientEmail}`,
        MANAGER_AGENT_ID
      )

      if (result.success) {
        const parsed = parseAgentResponse(result)
        setLatestAnalysis(parsed)

        const entry: AnalysisEntry = {
          ...parsed,
          id: crypto.randomUUID(),
          runTimestamp: new Date().toISOString(),
        }

        setAnalysisHistory((prev) => [entry, ...prev])
        setStatusMessage('Analysis complete. Email sent.')
      } else {
        setStatusMessage('Analysis failed: ' + (result.error || 'Unknown error'))
        const failedEntry: AnalysisEntry = {
          current_price: '-',
          price_change: '-',
          percentage_change: '-',
          market_status: '-',
          timestamp: new Date().toISOString(),
          email_sent: 'false',
          recipient: recipientEmail,
          status: 'failed',
          id: crypto.randomUUID(),
          runTimestamp: new Date().toISOString(),
        }
        setAnalysisHistory((prev) => [failedEntry, ...prev])
      }
    } catch (e) {
      setStatusMessage('Error: ' + (e instanceof Error ? e.message : 'Unknown error'))
    } finally {
      setIsRunning(false)
      setActiveAgentId(null)
    }
  }, [recipientEmail, sampleMode])

  // ---------------------------------------------------------------------------
  // Toggle schedule
  // ---------------------------------------------------------------------------

  const handleToggleSchedule = useCallback(async () => {
    if (scheduleActive === null) return
    setScheduleToggling(true)
    try {
      if (scheduleActive) {
        const result = await pauseSchedule(SCHEDULE_ID)
        if (result.success) {
          setScheduleActive(false)
          setStatusMessage('Schedule paused.')
        } else {
          setStatusMessage('Failed to pause schedule.')
        }
      } else {
        const result = await resumeSchedule(SCHEDULE_ID)
        if (result.success) {
          setScheduleActive(true)
          setStatusMessage('Schedule resumed.')
          // Re-fetch to get next run time
          const schedResult = await getSchedule(SCHEDULE_ID)
          if (schedResult.success && schedResult.schedule?.next_run_time) {
            setNextRunTime(schedResult.schedule.next_run_time)
          }
        } else {
          setStatusMessage('Failed to resume schedule.')
        }
      }
    } catch (e) {
      setStatusMessage('Error toggling schedule.')
    } finally {
      setScheduleToggling(false)
    }
  }, [scheduleActive])

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ------------------------------------------------------------------- */}
      {/* HEADER BAR */}
      {/* ------------------------------------------------------------------- */}
      <header className="border-b border-border bg-card">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FiActivity className="w-5 h-5 text-primary" />
            <h1 className="text-base font-semibold text-foreground tracking-tight">MSFT Stock Monitor</h1>
          </div>
          <div className="flex items-center gap-3">
            {/* Sample Data Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Sample Data</span>
              <Switch checked={sampleMode} onCheckedChange={handleSampleToggle} />
            </div>

            <Separator orientation="vertical" className="h-5" />

            {/* Gmail Badge */}
            <Badge variant="outline" className="rounded-sm text-xs gap-1.5 border-[hsl(160,70%,45%)]/30 text-[hsl(160,70%,45%)]">
              <FiMail className="w-3 h-3" />
              Gmail Connected
            </Badge>

            {/* Schedule Badge */}
            {scheduleActive !== null && (
              <Badge variant="outline" className={`rounded-sm text-xs gap-1.5 ${scheduleActive ? 'border-[hsl(160,70%,45%)]/30 text-[hsl(160,70%,45%)]' : 'border-yellow-500/30 text-yellow-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${scheduleActive ? 'bg-[hsl(160,70%,45%)]' : 'bg-yellow-500'}`} />
                {scheduleActive ? 'Active' : 'Paused'}
              </Badge>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-4 space-y-4">
        {/* ------------------------------------------------------------------- */}
        {/* LATEST ANALYSIS CARD (Hero) */}
        {/* ------------------------------------------------------------------- */}
        <Card className="border border-border rounded-sm">
          <CardHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Latest Analysis</CardTitle>
              {latestAnalysis?.timestamp && (
                <span className="text-xs text-muted-foreground">{formatDateShort(latestAnalysis.timestamp)}</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <PriceDisplay analysis={latestAnalysis} />
          </CardContent>
        </Card>

        {/* ------------------------------------------------------------------- */}
        {/* ACTION BAR */}
        {/* ------------------------------------------------------------------- */}
        <div className="flex items-center gap-3 flex-wrap">
          <Button onClick={handleRunNow} disabled={isRunning || sampleMode} className="rounded-sm gap-2 bg-primary text-primary-foreground hover:bg-primary/90">
            {isRunning ? (
              <FiLoader className="w-4 h-4 animate-spin" />
            ) : (
              <HiPlay className="w-4 h-4" />
            )}
            {isRunning ? 'Running...' : 'Run Now'}
          </Button>

          <Button variant="secondary" onClick={handleToggleSchedule} disabled={scheduleToggling || scheduleActive === null} className="rounded-sm gap-2">
            {scheduleToggling ? (
              <FiLoader className="w-4 h-4 animate-spin" />
            ) : scheduleActive ? (
              <HiPause className="w-4 h-4" />
            ) : (
              <HiPlay className="w-4 h-4" />
            )}
            {scheduleToggling ? 'Updating...' : scheduleActive ? 'Pause Schedule' : 'Resume Schedule'}
          </Button>
        </div>

        {/* ------------------------------------------------------------------- */}
        {/* STATUS MESSAGE (inline notification) */}
        {/* ------------------------------------------------------------------- */}
        {statusMessage && (
          <div className={`p-3 rounded-sm border text-sm ${statusMessage.includes('failed') || statusMessage.includes('Error') || statusMessage.includes('Please') ? 'bg-destructive/10 border-destructive/30 text-destructive' : 'bg-[hsl(160,70%,45%)]/10 border-[hsl(160,70%,45%)]/30 text-[hsl(160,70%,45%)]'}`}>
            {statusMessage}
          </div>
        )}

        {/* ------------------------------------------------------------------- */}
        {/* SETTINGS PANEL (Collapsible) */}
        {/* ------------------------------------------------------------------- */}
        <Collapsible open={settingsOpen} onOpenChange={setSettingsOpen}>
          <Card className="border border-border rounded-sm">
            <CollapsibleTrigger asChild>
              <button className="w-full flex items-center justify-between p-3 hover:bg-secondary/30 transition-colors">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <HiCog6Tooth className="w-4 h-4 text-muted-foreground" />
                  Settings
                </div>
                {settingsOpen ? (
                  <HiChevronUp className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <HiChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <Separator />
              <div className="p-3 space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground font-medium block mb-1.5">Recipient Email</label>
                  <div className="flex items-center gap-2">
                    <Input value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="you@example.com" className="rounded-sm bg-input border-border text-sm h-9 flex-1" type="email" />
                    <Button onClick={handleSaveEmail} size="sm" className="rounded-sm gap-1.5 h-9">
                      <FiSend className="w-3.5 h-3.5" />
                      Save
                    </Button>
                  </div>
                  {emailSaved && recipientEmail && (
                    <p className="text-xs text-[hsl(160,70%,45%)] mt-1.5 flex items-center gap-1">
                      <HiCheck className="w-3 h-3" />
                      Reports will be sent to {recipientEmail}
                    </p>
                  )}
                </div>
              </div>
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* ------------------------------------------------------------------- */}
        {/* SCHEDULE MANAGEMENT */}
        {/* ------------------------------------------------------------------- */}
        <Card className="border border-border rounded-sm">
          <CardHeader className="p-3 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Schedule</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Status */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Status</span>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${scheduleActive === true ? 'bg-[hsl(160,70%,45%)]' : scheduleActive === false ? 'bg-yellow-500' : 'bg-muted-foreground'}`} />
                  <span className="text-sm font-medium text-foreground">{scheduleActive === true ? 'Active' : scheduleActive === false ? 'Paused' : 'Loading...'}</span>
                </div>
              </div>

              {/* Next Run */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Next Run</span>
                <div className="flex items-center gap-1.5">
                  <HiClock className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground font-mono">{countdown}</span>
                </div>
              </div>

              {/* Frequency */}
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Frequency</span>
                <div className="flex items-center gap-1.5">
                  <HiSignal className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">{cronToHuman(CRON_EXPRESSION)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ------------------------------------------------------------------- */}
        {/* ANALYSIS HISTORY FEED */}
        {/* ------------------------------------------------------------------- */}
        <Card className="border border-border rounded-sm">
          <CardHeader className="p-3 pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Analysis History</CardTitle>
              <span className="text-xs text-muted-foreground">{analysisHistory.length} {analysisHistory.length === 1 ? 'entry' : 'entries'}</span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {analysisHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 px-4">
                <FiSearch className="w-8 h-8 text-muted-foreground mb-3" />
                <p className="text-sm text-muted-foreground text-center">No analyses recorded yet. Click Run Now to get your first stock analysis.</p>
              </div>
            ) : (
              <ScrollArea className="max-h-80">
                <div>
                  {/* Header row */}
                  <div className="flex items-center justify-between py-1.5 px-3 border-b border-border bg-secondary/30">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-[10px] text-muted-foreground uppercase font-medium w-16 flex-shrink-0">Time</span>
                      <span className="text-[10px] text-muted-foreground uppercase font-medium w-20 flex-shrink-0">Price</span>
                      <span className="text-[10px] text-muted-foreground uppercase font-medium w-20 flex-shrink-0">Change</span>
                      <span className="text-[10px] text-muted-foreground uppercase font-medium w-20 flex-shrink-0">Pct</span>
                    </div>
                    <span className="text-[10px] text-muted-foreground uppercase font-medium flex-shrink-0">Email</span>
                  </div>
                  {/* Data rows */}
                  {Array.isArray(analysisHistory) && analysisHistory.map((entry) => (
                    <HistoryRow key={entry.id} entry={entry} />
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* ------------------------------------------------------------------- */}
        {/* AGENT INFO */}
        {/* ------------------------------------------------------------------- */}
        <AgentInfoCard activeAgentId={activeAgentId} />
      </main>
    </div>
  )
}
