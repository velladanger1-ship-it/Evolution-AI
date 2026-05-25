import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import MonacoEditor from '@monaco-editor/react'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { toast } from '../lib/toast'
import { formatDistanceToNow } from 'date-fns'
import {
  Home, Code, Eye,
  Rocket, ExternalLink, History, ChevronDown,
  ChevronRight, Plus, Send, Sparkles
} from 'lucide-react'

function Editor() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const isNewProject = projectId === 'new'

  const [project, setProject] = useState(null)
  const [files, setFiles] = useState([])
  const [activeFile, setActiveFile] = useState(null)
  const [projectName, setProjectName] = useState('Untitled Project')
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState('saved')
  const [viewMode, setViewMode] = useState('code')
  const [chatMessages, setChatMessages] = useState([])
  const [chatInput, setChatInput] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [selectedModel, setSelectedModel] = useState('claude-3-sonnet-20241022')
  const [showHistory, setShowHistory] = useState(false)
  const [versions, setVersions] = useState([])
  const [cursorPosition, setCursorPosition] = useState({ line: 1, column: 1 })
  const [tokensUsed, setTokensUsed] = useState(0)
  const [deployedUrl, setDeployedUrl] = useState(null)
  const [deploymentStatus, setDeploymentStatus] = useState('draft')

  const saveTimeoutRef = useRef(null)
  const chatEndRef = useRef(null)

  // Load project
  useEffect(() => {
    if (!isNewProject && projectId) {
      loadProject()
      loadVersions()
    } else if (isNewProject) {
      createNewProject()
    }
  }, [projectId])

  const loadProject = async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single()

    if (error) {
      toast.error('Failed to load project')
      navigate('/dashboard')
    } else {
      setProject(data)
      setFiles(data.files || [])
      setProjectName(data.name)
      setDeployedUrl(data.deployed_url)
      setDeploymentStatus(data.deployment_status)
      if (data.files?.length > 0) {
        setActiveFile(data.files[0])
      }
    }
  }

  const loadVersions = async () => {
    const { data, error } = await supabase
      .from('project_versions')
      .select('*')
      .eq('project_id', projectId)
      .order('version', { ascending: false })
      .limit(5)

    if (!error && data) {
      setVersions(data)
    }
  }

  const createNewProject = async () => {
    const defaultFiles = [
      { path: 'index.html', content: `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My Bolt Project</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: system-ui, -apple-system, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
        }
        .container {
            background: white;
            border-radius: 20px;
            padding: 40px;
            text-align: center;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        h1 { color: #333; margin-bottom: 20px; }
        p { color: #666; margin-bottom: 30px; }
        button {
            background: #667eea;
            color: white;
            border: none;
            padding: 12px 30px;
            border-radius: 25px;
            cursor: pointer;
        }
        button:hover { transform: translateY(-2px); }
    </style>
</head>
<body>
    <div class="container">
        <h1>Welcome to Bolt</h1>
        <p>Start describing what you want to build in the chat!</p>
        <button onclick="alert('Ready to build!')">Get Started</button>
    </div>
</body>
</html>` },
      { path: 'style.css', content: '/* Your styles here */' },
      { path: 'script.js', content: '// Your code here' }
    ]

    const { data, error } = await supabase
      .from('projects')
      .insert({
        name: 'Untitled Project',
        files: defaultFiles,
        user_id: user.id
      })
      .select()
      .single()

    if (error) {
      toast.error('Failed to create project')
      navigate('/dashboard')
    } else {
      navigate(`/editor/${data.id}`, { replace: true })
    }
  }

  const saveProject = useCallback(async () => {
    if (!projectId || isNewProject) return

    setIsSaving(true)
    setSaveStatus('saving')

    const { error } = await supabase
      .from('projects')
      .update({
        files,
        name: projectName,
        updated_at: new Date()
      })
      .eq('id', projectId)

    if (error) {
      toast.error('Failed to save')
      setSaveStatus('error')
    } else {
      setSaveStatus('saved')
      setTimeout(() => setSaveStatus('idle'), 2000)
    }
    setIsSaving(false)
  }, [projectId, files, projectName, isNewProject])

  // Auto-save debounce
  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current)
    setSaveStatus('unsaved')
    saveTimeoutRef.current = setTimeout(() => {
      saveProject()
    }, 1500)
    return () => clearTimeout(saveTimeoutRef.current)
  }, [files, saveProject])

  // Scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  // File helpers
  const addNewFile = () => {
    const filename = prompt('Enter filename (e.g., about.html, app.js):', 'newfile.html')
    if (!filename) return

    const extension = filename.split('.').pop()
    let content = ''
    if (extension === 'html') content = '<!DOCTYPE html>\n<html>\n<head>\n    <title>New Page</title>\n</head>\n<body>\n    <h1>New Page</h1>\n</body>\n</html>'
    else if (extension === 'css') content = '/* New styles */\n'
    else if (extension === 'js') content = '// New code\n'
    else content = ''

    const newFile = { path: filename, content }
    setFiles([...files, newFile])
    setActiveFile(newFile)
    toast.success(`Created ${filename}`)
  }

  const updateFileContent = (path, content) => {
    setFiles(prev => prev.map(f => f.path === path ? { ...f, content } : f))
    setActiveFile(prev => prev && prev.path === path ? { ...prev, content } : prev)
  }

  const getFileIcon = (path) => {
    const ext = path.split('.').pop()
    if (ext === 'html') return '🌐'
    if (ext === 'css') return '🎨'
    if (ext === 'js') return '⚡'
    return '📄'
  }

  // Generate preview HTML
  const getPreviewHTML = () => {
    const htmlFile = files.find(f => f.path === 'index.html')
    if (!htmlFile) return '<h1>No index.html found</h1>'

    let html = htmlFile.content
    const cssFiles = files.filter(f => f.path.endsWith('.css'))
    const jsFiles = files.filter(f => f.path.endsWith('.js'))

    cssFiles.forEach(css => {
      const styleTag = `<style>/* ${css.path} */\n${css.content}</style>`
      html = html.replace('</head>', styleTag + '</head>')
    })

    jsFiles.forEach(js => {
      const scriptTag = `<script>// ${js.path}\n${js.content}</script>`
      html = html.replace('</body>', scriptTag + '</body>')
    })

    return html
  }

  // AI Generation
  const generateCode = async () => {
    if (!chatInput.trim() || isGenerating) return

    const userMessage = { role: 'user', content: chatInput, timestamp: new Date() }
    setChatMessages(prev => [...prev, userMessage])
    const promptText = chatInput
    setChatInput('')
    setIsGenerating(true)

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          prompt: promptText,
          existingFiles: files,
          model: selectedModel,
          conversationHistory: chatMessages.slice(-5)
        })
      })

      const data = await response.json()

      if (data.files) {
        setFiles(data.files)
        setActiveFile(data.files[0])
        const aiMessage = {
          role: 'assistant',
          content: data.explanation || 'Code generated successfully!',
          filesChanged: data.files.length,
          timestamp: new Date()
        }
        setChatMessages(prev => [...prev, aiMessage])

        // Switch to preview tab on first generation
        if (chatMessages.length === 0) {
          setViewMode('preview')
        }

        toast.success(`Generated ${data.files.length} files`)
      } else {
        throw new Error('No files generated')
      }
    } catch (error) {
      toast.error('Generation failed. Please try again.')
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        error: true,
        timestamp: new Date()
      }])
    } finally {
      setIsGenerating(false)
    }
  }

  // Deployment
  const deployProject = async () => {
    if (!projectId) return

    toast.info('Deploying...')

    try {
      const htmlContent = getPreviewHTML()
      const fileName = `${projectId}/index.html`

      const { error: uploadError } = await supabase.storage
        .from('deployments')
        .upload(fileName, htmlContent, { upsert: true, contentType: 'text/html' })

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('deployments')
        .getPublicUrl(fileName)

      const { error: updateError } = await supabase
        .from('projects')
        .update({
          deployed_url: publicUrl,
          deployment_status: 'deployed'
        })
        .eq('id', projectId)

      if (updateError) throw updateError

      setDeployedUrl(publicUrl)
      setDeploymentStatus('deployed')
      toast.success('Deployed successfully!')
    } catch (error) {
      toast.error('Deployment failed')
    }
  }

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        saveProject()
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        if (chatInput.trim()) generateCode()
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault()
        setViewMode(viewMode === 'code' ? 'preview' : 'code')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [chatInput, viewMode, saveProject])

  return (
    <div className="h-screen flex flex-col bg-page overflow-hidden">
      {/* Header */}
      <header className="bg-surface border-b border-border h-12 flex items-center px-4 gap-3">
        <button onClick={() => navigate('/dashboard')} className="text-text-muted hover:text-text">
          <Home className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-border" />

        <div className="flex items-center gap-2 flex-1">
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            onBlur={saveProject}
            className="bg-transparent text-text font-medium text-sm px-2 py-1 rounded focus:outline-none focus:bg-card"
          />
          <div className={`text-xs px-2 py-0.5 rounded-full ${
            saveStatus === 'saved' ? 'bg-green-500/20 text-green-400' :
            saveStatus === 'saving' ? 'bg-yellow-500/20 text-yellow-400' :
            saveStatus === 'unsaved' ? 'bg-amber-500/20 text-amber-400' :
            'text-text-muted'
          }`}>
            {saveStatus === 'saved' && 'Saved'}
            {saveStatus === 'saving' && 'Saving...'}
            {saveStatus === 'unsaved' && 'Unsaved'}
            {saveStatus === 'error' && 'Error'}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`p-1.5 rounded-md transition-colors ${
              showHistory ? 'bg-accent/20 text-accent' : 'text-text-muted hover:text-text hover:bg-card'
            }`}
          >
            <History className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('code')}
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'code' ? 'bg-accent/20 text-accent' : 'text-text-muted hover:text-text hover:bg-card'
            }`}
          >
            <Code className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('preview')}
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'preview' ? 'bg-accent/20 text-accent' : 'text-text-muted hover:text-text hover:bg-card'
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={deployProject}
            className="bg-accent hover:bg-accent-hover text-white px-3 py-1 rounded-md text-sm flex items-center gap-1.5 transition-colors ml-2"
          >
            <Rocket className="w-3.5 h-3.5" />
            Deploy
          </button>
          {deployedUrl && (
            <a
              href={deployedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 rounded-md text-accent hover:bg-accent/20 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </header>

      {/* Main area */}
      <div className="flex-1 flex overflow-hidden">
        {/* File Sidebar */}
        <div className="w-52 bg-surface border-r border-border flex flex-col">
          <div className="p-3 border-b border-border flex justify-between items-center">
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">Files</span>
            <button onClick={addNewFile} className="p-1 rounded text-text-muted hover:text-text hover:bg-card">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {files.map(file => (
              <button
                key={file.path}
                onClick={() => setActiveFile(file)}
                className={`w-full text-left px-2 py-1.5 rounded text-sm flex items-center gap-2 transition-colors ${
                  activeFile?.path === file.path
                    ? 'bg-accent/20 text-accent'
                    : 'text-text-muted hover:text-text hover:bg-card'
                }`}
              >
                <span>{getFileIcon(file.path)}</span>
                <span className="truncate flex-1">{file.path}</span>
              </button>
            ))}
          </div>

          {/* Versions section */}
          <div className="border-t border-border">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="w-full p-2 text-left text-xs text-text-muted hover:text-text flex items-center justify-between"
            >
              <span className="uppercase tracking-wide">History</span>
              {showHistory ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
            {showHistory && (
              <div className="p-2 space-y-1">
                {versions.map(version => (
                  <div key={version.id} className="text-xs text-text-muted p-1">
                    v{version.version} - {formatDistanceToNow(new Date(version.created_at), { addSuffix: true })}
                  </div>
                ))}
                {versions.length === 0 && (
                  <div className="text-xs text-text-muted p-1">No versions yet</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Editor/Preview area */}
        <div className="flex-1 flex flex-col">
          {viewMode === 'code' && activeFile && (
            <MonacoEditor
              height="100%"
              language={activeFile.path.endsWith('.html') ? 'html' :
                       activeFile.path.endsWith('.css') ? 'css' : 'javascript'}
              value={activeFile.content}
              onChange={(value) => updateFileContent(activeFile.path, value ?? '')}
              onMount={(editor) => {
                editor.onDidChangeCursorPosition((e) => {
                  setCursorPosition({ line: e.position.lineNumber, column: e.position.column })
                })
              }}
              theme="vs-dark"
              options={{
                fontSize: 13,
                fontFamily: 'JetBrains Mono, monospace',
                minimap: { enabled: false },
                automaticLayout: true,
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                renderWhitespace: 'selection',
                cursorBlinking: 'phase',
                smoothScrolling: true,
                lineNumbers: 'on',
                renderLineHighlight: 'all'
              }}
            />
          )}

          {viewMode === 'preview' && (
            <iframe
              srcDoc={getPreviewHTML()}
              title="preview"
              className="w-full h-full bg-white"
              sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-modals"
            />
          )}
        </div>

        {/* Chat Panel */}
        <div className="w-80 bg-surface border-l border-border flex flex-col">
          <div className="p-3 border-b border-border flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <span className="text-sm font-medium text-text">AI Assistant</span>
            </div>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="bg-card border border-border rounded text-xs text-text px-2 py-1 focus:outline-none focus:border-accent"
            >
              <option value="claude-3-sonnet-20241022">claude-sonnet-4</option>
              <option value="claude-3-haiku-20240307">claude-haiku-4</option>
            </select>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {chatMessages.length === 0 && (
              <div className="text-center py-8">
                <div className="w-12 h-12 bg-accent/20 rounded-lg flex items-center justify-center mx-auto mb-3">
                  <Sparkles className="w-6 h-6 text-accent" />
                </div>
                <p className="text-text-muted text-sm">Describe what you want to build</p>
                <div className="mt-4 space-y-2">
                  <button
                    onClick={() => setChatInput('Create a modern portfolio with dark theme and project gallery')}
                    className="w-full text-left text-xs bg-card border border-border rounded-lg p-2 text-text-muted hover:text-text hover:border-accent transition-colors"
                  >
                    Create a modern portfolio
                  </button>
                  <button
                    onClick={() => setChatInput('Build a task manager with local storage and dark mode')}
                    className="w-full text-left text-xs bg-card border border-border rounded-lg p-2 text-text-muted hover:text-text hover:border-accent transition-colors"
                  >
                    Build a task manager
                  </button>
                  <button
                    onClick={() => setChatInput('Make a restaurant landing page with menu and reservation form')}
                    className="w-full text-left text-xs bg-card border border-border rounded-lg p-2 text-text-muted hover:text-text hover:border-accent transition-colors"
                  >
                    Restaurant landing page
                  </button>
                </div>
              </div>
            )}

            {chatMessages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-lg px-3 py-2 ${
                  msg.role === 'user'
                    ? 'bg-accent/20 text-text'
                    : 'bg-card border border-border text-text'
                }`}>
                  <div className="text-xs opacity-70 mb-1">
                    {msg.role === 'user' ? 'You' : 'Bolt AI'}
                  </div>
                  <div className="text-sm whitespace-pre-wrap">{msg.content}</div>
                  {msg.filesChanged && (
                    <div className="text-xs text-accent mt-1">
                      {msg.filesChanged} files updated
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isGenerating && (
              <div className="flex justify-start">
                <div className="bg-card border border-border rounded-lg px-3 py-2">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="p-3 border-t border-border">
            <div className="flex gap-2">
              <textarea
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    generateCode()
                  }
                }}
                placeholder="Describe what to build..."
                rows={2}
                className="flex-1 bg-card border border-border rounded-lg px-3 py-2 text-text text-sm resize-none focus:outline-none focus:border-accent placeholder:text-text-placeholder"
              />
              <button
                onClick={generateCode}
                disabled={isGenerating || !chatInput.trim()}
                className="bg-accent hover:bg-accent-hover text-white px-3 rounded-lg disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-text-muted mt-2 flex justify-between">
              <span>Enter to send, Shift+Enter for new line</span>
              <span className="text-accent">{tokensUsed} tokens</span>
            </div>
          </div>
        </div>
      </div>

      {/* Status Bar */}
      <div className="bg-surface border-t border-border h-[22px] flex items-center justify-between px-3 text-xs text-text-muted">
        <div className="flex items-center gap-3">
          <span>{saveStatus === 'saved' ? 'All changes saved' : 'Unsaved changes'}</span>
          <span>v{project?.version || 1}</span>
          <span>{activeFile?.path || 'No file open'}</span>
        </div>
        <div className="flex items-center gap-3">
          <span>{selectedModel === 'claude-3-sonnet-20241022' ? 'Claude Sonnet 4' : 'Claude Haiku 4'}</span>
          <span>Ln {cursorPosition.line}, Col {cursorPosition.column}</span>
        </div>
      </div>
    </div>
  )
}

export default Editor
