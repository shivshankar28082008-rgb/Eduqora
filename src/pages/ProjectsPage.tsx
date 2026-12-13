import React, { useState } from 'react';
import {
  Plus,
  Code2,
  Clock,
  Trash2,
  Copy,
  Edit3,
  Download,
  ExternalLink,
  Check,
  Search,
  Cloud,
  LogIn,
  RotateCcw,
  X,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { projectService } from '../services/projectService';
import { useToast } from '../components/Toast';
import { LanguageIcon } from '../components/LanguageIcon';
import { Project, ProjectTemplate } from '../types';

interface ProjectsPageProps {
  onNavigate: (route: string) => void;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({ onNavigate }) => {
  const { toast } = useToast();
  const { isAuthenticated, isEmailVerified } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isLoggedIn = isAuthenticated && isEmailVerified;
  const [projects, setProjects] = useState<Project[]>(projectService.getProjects());
  const [templates] = useState<ProjectTemplate[]>(projectService.getTemplates());
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState<{ id: string; title: string } | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('portfolio-starter');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const refreshProjects = () => {
    setProjects(projectService.getProjects());
  };

  const handleCreateProject = () => {
    const created = projectService.createProjectFromTemplate(
      selectedTemplateId,
      customTitle.trim() || undefined
    );
    refreshProjects();
    setIsNewProjectModalOpen(false);
    setCustomTitle('');
    toast('Project Created!', `Initialized "${created.title}" in Code Lab.`, 'success');
    onNavigate(`#/code-lab?project=${created.id}`);
  };

  const handleDuplicate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const dup = projectService.duplicateProject(id);
    if (dup) {
      refreshProjects();
      toast('Project Duplicated', `Created copy "${dup.title}".`, 'success');
    }
  };

  const handleDelete = (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingProject({ id, title });
  };

  const confirmDeleteProject = () => {
    if (!deletingProject) return;
    projectService.deleteProject(deletingProject.id);
    refreshProjects();
    toast('Project Deleted', `Removed "${deletingProject.title}".`, 'info');
    setDeletingProject(null);
  };

  const handleStartRename = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingId(project.id);
    setRenameTitle(project.title);
  };

  const handleSaveRename = (id: string) => {
    const proj = projectService.getProjectById(id);
    if (proj && renameTitle.trim()) {
      proj.title = renameTitle.trim();
      projectService.saveProject(proj);
      refreshProjects();
      toast('Project Renamed', `Updated to "${proj.title}".`, 'success');
    }
    setRenamingId(null);
  };

  const handleDownload = (project: Project, e: React.MouseEvent) => {
    e.stopPropagation();
    projectService.downloadProject(project);
    toast('Project Downloaded', `Exported "${project.title}".`, 'info');
  };

  const filteredProjects = projects.filter(
    (p) =>
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.language.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1.5">
            Workspace Projects · Code Lab &amp; Templates
          </p>
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight text-balance">
            My Projects
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage your personal coding projects, starter templates, and Code Lab files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewProjectModalOpen(true)}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {!isLoggedIn && (
        <div className="mb-8 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <Cloud className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>
              Using local browser workspace. Sign in only when you want to back up and sync your projects to the cloud.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              navigate('/login', {
                state: { from: { pathname: location.pathname, search: location.search } },
              })
            }
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In to Save to Cloud
          </button>
        </div>
      )}

      {/* Search Input */}
      <div className="relative mb-8 max-w-sm">
        <label htmlFor="projects-filter-input" className="sr-only">
          Filter projects by title or language
        </label>
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          id="projects-filter-input"
          type="text"
          placeholder="Filter projects by title or language..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 text-xs outline-none focus:border-indigo-500 transition"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear project filter"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Projects Grid or Context-Aware Empty State */}
      {filteredProjects.length === 0 ? (
        searchQuery.trim() && projects.length > 0 ? (
          <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
            <Search className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              No projects match &ldquo;{searchQuery}&rdquo;
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Clear your search filter to view your existing projects or create a new template.
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Filter</span>
              </button>
              <button
                type="button"
                onClick={() => setIsNewProjectModalOpen(true)}
                className="min-h-[40px] px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition"
              >
                New Project
              </button>
            </div>
          </div>
        ) : (
          <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
            <Code2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">No Projects Yet</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
              Build your first project in Codevaible Code Lab or initialize one from a starter template.
            </p>
            <button
              type="button"
              onClick={() => setIsNewProjectModalOpen(true)}
              className="mt-5 min-h-[42px] px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition"
            >
              Create First Project
            </button>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((p) => (
            <div
              key={p.id}
              onClick={() => onNavigate(`#/code-lab?project=${p.id}`)}
              className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-indigo-400 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 font-mono uppercase">
                    <LanguageIcon id={p.language} size={14} />
                    <span>{p.language}</span>
                  </span>

                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition">
                    <button
                      type="button"
                      onClick={(e) => handleStartRename(p, e)}
                      aria-label={`Rename ${p.title}`}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      title="Rename"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDuplicate(p.id, e)}
                      aria-label={`Duplicate ${p.title}`}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDownload(p, e)}
                      aria-label={`Download ${p.title}`}
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      title="Download JSON"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDelete(p.id, p.title, e)}
                      aria-label={`Delete ${p.title}`}
                      className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-500"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {renamingId === p.id ? (
                  <div className="flex items-center gap-1 mb-2" onClick={(e) => e.stopPropagation()}>
                    <label htmlFor={`rename-${p.id}`} className="sr-only">
                      Rename project
                    </label>
                    <input
                      id={`rename-${p.id}`}
                      type="text"
                      value={renameTitle}
                      onChange={(e) => setRenameTitle(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSaveRename(p.id)}
                      autoFocus
                      className="w-full px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(p.id)}
                      aria-label="Save project name"
                      className="p-1.5 bg-indigo-600 text-white rounded-lg"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <h2 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition truncate">
                    {p.title}
                  </h2>
                )}

                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {p.description}
                </p>

                {/* File List */}
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-4 truncate">
                  {p.files.map((f) => f.name).join(' · ')}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(p.updatedAt).toLocaleDateString()}
                </span>
                <span className="text-indigo-600 dark:text-indigo-400 font-semibold group-hover:underline flex items-center gap-1">
                  Open IDE <ExternalLink className="w-3 h-3" />
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Project Modal with Templates */}
      {isNewProjectModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in"
          onClick={() => setIsNewProjectModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create new project"
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Create New Project
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Choose a starter template or begin with a clean workspace.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewProjectModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-6">
              <label
                htmlFor="new-project-name"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Project Name
              </label>
              <input
                id="new-project-name"
                type="text"
                placeholder="e.g. Portfolio Landing Page"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs outline-none focus:border-indigo-500 transition"
              />
            </div>

            <div className="space-y-2 mb-6">
              <p className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Choose Starter Template
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {templates.map((tmpl) => (
                  <button
                    type="button"
                    key={tmpl.id}
                    onClick={() => setSelectedTemplateId(tmpl.id)}
                    className={`p-4 rounded-xl border text-left cursor-pointer transition ${
                      selectedTemplateId === tmpl.id
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 dark:border-indigo-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {tmpl.title}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] uppercase font-mono text-slate-600 dark:text-slate-300">
                        <LanguageIcon id={tmpl.language} size={12} />
                        <span>{tmpl.language}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {tmpl.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsNewProjectModalOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateProject}
                className="min-h-[40px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition"
              >
                Launch in Code Lab
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => setDeletingProject(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm project deletion"
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Delete Project?</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Remove <strong className="text-slate-900 dark:text-white">{deletingProject.title}</strong> from your workspace? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingProject(null)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteProject}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
              >
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
