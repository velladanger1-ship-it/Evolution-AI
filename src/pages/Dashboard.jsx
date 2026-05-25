import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { toast } from '../lib/toast'
import { formatDistanceToNow } from 'date-fns'
import {
  Zap, Plus, LogOut, MoreVertical,
  ExternalLink, Copy, Trash2, Edit, Globe,
  FileCode
} from 'lucide-react'

function Dashboard() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [menuOpen, setMenuOpen] = useState(null)
  const [renameModal, setRenameModal] = useState(null)
  const [newName, setNewName] = useState('')
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()

  useEffect(() => {
    loadProjects()
  }, [])

  const loadProjects = async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('updated_at', { ascending: false })

    if (error) {
      toast.error('Failed to load projects')
    } else {
      setProjects(data || [])
    }
    setLoading(false)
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
    } else {
      navigate(`/editor/${data.id}`)
    }
  }

  const duplicateProject = async (project) => {
    const { error } = await supabase
      .from('projects')
      .insert({
        name: `Copy of ${project.name}`,
        files: project.files,
        user_id: user.id
      })
      .select()
      .single()

    if (error) {
      toast.error('Failed to duplicate')
    } else {
      toast.success('Project duplicated')
      loadProjects()
    }
    setMenuOpen(null)
  }

  const renameProject = async () => {
    if (!renameModal || !newName.trim()) return

    const { error } = await supabase
      .from('projects')
      .update({ name: newName })
      .eq('id', renameModal.id)

    if (error) {
      toast.error('Failed to rename')
    } else {
      toast.success('Project renamed')
      loadProjects()
    }
    setRenameModal(null)
    setNewName('')
    setMenuOpen(null)
  }

  const deleteProject = async (projectId) => {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId)

    if (error) {
      toast.error('Failed to delete')
    } else {
      toast.success('Project deleted')
      loadProjects()
    }
    setMenuOpen(null)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <div className="text-text-muted">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-page">
      {/* Header */}
      <nav className="bg-surface border-b border-border px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-r from-accent to-accent-hover rounded-lg flex items-center justify-center">
                <Zap className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold text-text">Bolt</span>
            </div>
            <div className="w-px h-5 bg-border" />
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 bg-accent/20 rounded-full flex items-center justify-center">
                <span className="text-xs text-accent">
                  {user?.email?.[0]?.toUpperCase() || 'U'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={createNewProject}
              className="bg-accent hover:bg-accent-hover text-white px-3 py-1.5 rounded-lg text-sm flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
            <button
              onClick={logout}
              className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-card transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {projects.length === 0 ? (
          // Hero strip for no projects
          <div className="text-center py-16">
            <div className="w-20 h-20 bg-card rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Zap className="w-10 h-10 text-accent" />
            </div>
            <h2 className="text-2xl font-semibold text-text mb-2">Start building with AI</h2>
            <p className="text-text-muted mb-6">Describe what you want - Bolt generates the code.</p>
            <button
              onClick={createNewProject}
              className="bg-accent hover:bg-accent-hover text-white px-6 py-3 rounded-lg font-medium transition-colors"
            >
              New Project
            </button>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <h1 className="text-xl font-semibold text-text">Your Projects</h1>
              <p className="text-text-muted text-sm mt-1">Continue building where you left off</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {projects.map((project) => (
                <div key={project.id} className="bg-card card-border rounded-card hover:shadow-lg transition-all relative">
                  <div className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 bg-accent/20 rounded-lg flex items-center justify-center">
                          <FileCode className="w-4 h-4 text-accent" />
                        </div>
                        <div>
                          <h3 className="font-medium text-text">{project.name}</h3>
                          <p className="text-xs text-text-muted">
                            Updated {formatDistanceToNow(new Date(project.updated_at), { addSuffix: true })}
                          </p>
                        </div>
                      </div>
                      <div className="relative">
                        <button
                          onClick={() => setMenuOpen(menuOpen === project.id ? null : project.id)}
                          className="p-1 rounded hover:bg-surface transition-colors"
                        >
                          <MoreVertical className="w-4 h-4 text-text-muted" />
                        </button>
                        {menuOpen === project.id && (
                          <div className="absolute right-0 top-6 mt-1 w-36 bg-card border border-border rounded-lg shadow-lg z-10">
                            <button
                              onClick={() => {
                                setRenameModal(project)
                                setNewName(project.name)
                              }}
                              className="w-full px-3 py-2 text-left text-sm text-text hover:bg-surface flex items-center gap-2"
                            >
                              <Edit className="w-3 h-3" /> Rename
                            </button>
                            <button
                              onClick={() => duplicateProject(project)}
                              className="w-full px-3 py-2 text-left text-sm text-text hover:bg-surface flex items-center gap-2"
                            >
                              <Copy className="w-3 h-3" /> Duplicate
                            </button>
                            <button
                              onClick={() => deleteProject(project.id)}
                              className="w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-surface flex items-center gap-2"
                            >
                              <Trash2 className="w-3 h-3" /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-text-muted line-clamp-2 mb-3">
                      {project.description || 'No description'}
                    </p>

                    <div className="flex items-center gap-2 mb-4">
                      {project.deployment_status === 'deployed' ? (
                        <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Globe className="w-3 h-3" /> Live
                        </span>
                      ) : (
                        <span className="text-xs bg-gray-500/20 text-text-muted px-2 py-0.5 rounded-full">
                          Draft
                        </span>
                      )}
                      <span className="text-xs text-text-muted">v{project.version}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => navigate(`/editor/${project.id}`)}
                        className="flex-1 bg-surface hover:bg-card border border-border text-text py-1.5 rounded-lg text-sm transition-colors"
                      >
                        Open
                      </button>
                      {project.deployed_url && (
                        <a
                          href={project.deployed_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-accent hover:bg-accent/20 transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Rename Modal */}
      {renameModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setRenameModal(null)}>
          <div className="bg-card border border-border rounded-card p-5 w-96 max-w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-text mb-4">Rename Project</h3>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-text mb-4 focus:outline-none focus:border-accent"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={() => setRenameModal(null)}
                className="flex-1 bg-surface border border-border text-text py-2 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={renameProject}
                className="flex-1 bg-accent text-white py-2 rounded-lg"
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Dashboard
