import { Project, ProjectTemplate, LanguageId, ProjectFile } from '../types';
import { PROJECT_TEMPLATES } from '../data/projectTemplates';
import { storageService } from './storageService';
import { authService } from './authService';
import { firebaseService } from './firebaseService';
import { auth as firebaseAuth } from './firebase';
import { supabaseService } from './supabaseService';
import { syncProjectToServer } from './cmsService';

const STARTER_TEMPLATE_BY_ID = new Map(
  PROJECT_TEMPLATES.map((t) => [`proj-${t.id}`, t])
);

const ownedCloudIdsByUser = new Map<string, Set<string>>();

function getUidSuffix(ownerId: string): string {
  return ownerId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || 'user';
}

function isStarterProjectId(projectId: string): boolean {
  return STARTER_TEMPLATE_BY_ID.has(projectId);
}

function getScopedStarterId(projectId: string, ownerId: string): string {
  return `${projectId}-${getUidSuffix(ownerId)}`.slice(0, 128);
}

/**
 * Returns true if the project still matches its bundled starter template verbatim
 * (never edited by the student), so we avoid wasting Firestore writes or colliding
 * with global starter document IDs on sign-in.
 */
function isUntouchedStarterProject(project: Project): boolean {
  const tmpl = STARTER_TEMPLATE_BY_ID.get(project.id);
  if (!tmpl) return false;
  if (project.title !== tmpl.title || project.language !== tmpl.language) return false;
  if ((project.description || '') !== (tmpl.description || '')) return false;
  if (!Array.isArray(project.files) || project.files.length !== tmpl.files.length) return false;
  return tmpl.files.every((tf, idx) => {
    const pf = project.files[idx];
    return pf && pf.name === tf.name && pf.language === tf.language && (pf.content || '') === (tf.content || '');
  });
}

function resolveCloudProjectForUser(project: Project, ownerId: string): Project | null {
  if (!isStarterProjectId(project.id)) {
    return project;
  }
  const ownedIds = ownedCloudIdsByUser.get(ownerId);
  if (ownedIds?.has(project.id)) {
    return project;
  }
  if (isUntouchedStarterProject(project)) {
    return null;
  }
  return {
    ...project,
    id: getScopedStarterId(project.id, ownerId),
  };
}

function syncProjectSaveToCloud(project: Project): void {
  const fbUid = firebaseAuth.currentUser?.uid;
  const currentUser = authService.getCurrentUser();
  syncProjectToServer({
    id: project.id,
    userId: fbUid || (currentUser?.id && currentUser.id !== 'usr_guest' ? currentUser.id : null),
    authorName: firebaseAuth.currentUser?.displayName || currentUser?.name || undefined,
    authorEmail: firebaseAuth.currentUser?.email || currentUser?.email || undefined,
    title: project.title,
    description: project.description,
    language: project.language,
    files: project.files,
  });

  if (fbUid) {
    const cloudProject = resolveCloudProjectForUser(project, fbUid);
    if (!cloudProject) return;
    firebaseService.saveProject(cloudProject, fbUid).catch(() => {});
    return;
  }
  if (supabaseService.isConfigured() && authService.isLoggedIn()) {
    supabaseService.saveProject(project, authService.getCurrentUser().id).catch(() => {});
  }
}

function syncProjectDeleteToCloud(projectId: string): void {
  const fbUid = firebaseAuth.currentUser?.uid;
  if (fbUid) {
    if (isStarterProjectId(projectId)) {
      const ownedIds = ownedCloudIdsByUser.get(fbUid);
      if (ownedIds?.has(projectId)) {
        firebaseService.deleteProject(projectId).catch(() => {});
      }
      const scopedId = getScopedStarterId(projectId, fbUid);
      if (ownedIds?.has(scopedId)) {
        firebaseService.deleteProject(scopedId).catch(() => {});
      }
      return;
    }
    firebaseService.deleteProject(projectId).catch(() => {});
    return;
  }
  if (supabaseService.isConfigured() && authService.isLoggedIn()) {
    supabaseService.deleteProject(projectId, authService.getCurrentUser().id).catch(() => {});
  }
}

export const projectService = {
  getProjects(): Project[] {
    return storageService.getProjects();
  },

  getProjectById(id: string): Project | undefined {
    return storageService.getProjects().find(p => p.id === id);
  },

  getTemplates(): ProjectTemplate[] {
    return PROJECT_TEMPLATES;
  },

  createProjectFromTemplate(templateId: string, customTitle?: string): Project {
    const tmpl = PROJECT_TEMPLATES.find(t => t.id === templateId) || PROJECT_TEMPLATES[0];
    const newId = 'proj-' + Date.now();
    const newProject: Project = {
      id: newId,
      title: customTitle || tmpl.title,
      description: tmpl.description,
      language: tmpl.language,
      files: tmpl.files.map((f, idx) => ({
        id: `f-${newId}-${idx}`,
        name: f.name,
        language: f.language,
        content: f.content,
        isEntry: f.isEntry,
      })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const current = storageService.getProjects();
    storageService.saveProjects([newProject, ...current]);

    syncProjectSaveToCloud(newProject);

    authService.addXP(50, `Created Project ${newProject.title}`);
    storageService.addActivity({
      type: 'project_created',
      title: `Created ${newProject.title}`,
      detail: `Initialized project with ${newProject.files.length} files in Code Lab.`,
      xpGained: 50,
    });

    return newProject;
  },

  createBlankProject(title: string, language: LanguageId = 'html'): Project {
    const newId = 'proj-' + Date.now();
    let initialFiles: ProjectFile[] = [
      { 
        id: `f-${newId}-0`, 
        name: 'index.html', 
        language: 'html' as const, 
        content: '', 
        isEntry: true 
      },
      { 
        id: `f-${newId}-1`, 
        name: 'styles.css', 
        language: 'css' as const, 
        content: '', 
      },
      { 
        id: `f-${newId}-2`, 
        name: 'script.js', 
        language: 'javascript' as const, 
        content: '', 
      },
    ];

    if (language === 'python') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'main.py', language: 'python' as const, content: '', isEntry: true },
      ];
    } else if (language === 'sql') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'query.sql', language: 'sql' as const, content: '', isEntry: true },
      ];
    } else if (language === 'c') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'main.c', language: 'c' as const, content: '', isEntry: true },
      ];
    } else if (language === 'cpp') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'main.cpp', language: 'cpp' as const, content: '', isEntry: true },
      ];
    } else if (language === 'java') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'Main.java', language: 'java' as const, content: '', isEntry: true },
      ];
    } else if (language === 'php') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'index.php', language: 'php' as const, content: '', isEntry: true },
      ];
    } else if (language === 'javascript') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'index.js', language: 'javascript' as const, content: '', isEntry: true },
      ];
    } else if (language === 'go') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'main.go', language: 'go' as const, content: '', isEntry: true },
      ];
    } else if (language === 'rust') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'main.rs', language: 'rust' as const, content: '', isEntry: true },
      ];
    } else if (language === 'csharp') {
      initialFiles = [
        { id: `f-${newId}-0`, name: 'Program.cs', language: 'csharp' as const, content: '', isEntry: true },
      ];
    } else if (language === 'css') {
      initialFiles = [
        {
          id: `f-${newId}-0`,
          name: 'styles.css',
          language: 'css' as const,
          content: '',
          isEntry: true,
        },
      ];
    }

    const newProject: Project = {
      id: newId,
      title: title.trim() || 'Untitled Project',
      description: 'Custom coding project created in Codevaible Code Lab.',
      language,
      files: initialFiles,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const current = storageService.getProjects();
    storageService.saveProjects([newProject, ...current]);

    syncProjectSaveToCloud(newProject);

    return newProject;
  },

  saveProject(updated: Project): void {
    const current = storageService.getProjects();
    const idx = current.findIndex(p => p.id === updated.id);
    const stamped = { ...updated, updatedAt: Date.now() };

    if (idx >= 0) {
      current[idx] = stamped;
      storageService.saveProjects(current);
    } else {
      storageService.saveProjects([stamped, ...current]);
    }

    syncProjectSaveToCloud(stamped);
  },

  duplicateProject(id: string): Project | null {
    const existing = this.getProjectById(id);
    if (!existing) return null;

    const newId = 'proj-' + Date.now();
    const duplicated: Project = {
      ...existing,
      id: newId,
      title: `${existing.title} (Copy)`,
      files: existing.files.map(f => ({
        ...f,
        id: 'f-' + newId + '-' + Math.random().toString(36).substring(2, 6),
      })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const current = storageService.getProjects();
    storageService.saveProjects([duplicated, ...current]);

    syncProjectSaveToCloud(duplicated);

    return duplicated;
  },

  deleteProject(id: string): boolean {
    const current = storageService.getProjects();
    const filtered = current.filter(p => p.id !== id);
    if (filtered.length === current.length) return false;
    storageService.saveProjects(filtered);

    syncProjectDeleteToCloud(id);

    return true;
  },

  downloadProject(project: Project): void {
    // Generate combined bundle or single download
    const bundle: Record<string, string> = {};
    project.files.forEach(f => {
      bundle[f.name] = f.content;
    });

    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]/g, '-')}-codevaible.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  /**
   * Syncs all local projects to Cloud Database (Supabase primary, Firebase fallback)
   */
  async syncAllToCloud(userId: string): Promise<{ syncedCount: number; errors: string[] }> {
    const localProjects = storageService.getProjects();
    const errors: string[] = [];
    let syncedCount = 0;
    const useFirebase = Boolean(firebaseAuth.currentUser && firebaseAuth.currentUser.uid === userId);
    const useSupabase = !useFirebase && supabaseService.isConfigured();

    if (useFirebase && !ownedCloudIdsByUser.has(userId)) {
      try {
        const existing = await firebaseService.getUserProjects(userId);
        ownedCloudIdsByUser.set(userId, new Set(existing.map((p) => p.id)));
      } catch {
        // Proceed safely with scoped starter IDs
      }
    }

    for (const project of localProjects) {
      try {
        if (useFirebase) {
          const cloudProject = resolveCloudProjectForUser(project, userId);
          if (!cloudProject) continue;
          await firebaseService.saveProject(cloudProject, userId);
          const owned = ownedCloudIdsByUser.get(userId) || new Set<string>();
          owned.add(cloudProject.id);
          ownedCloudIdsByUser.set(userId, owned);
        } else if (useSupabase) {
          await supabaseService.saveProject(project, userId);
        } else {
          const cloudProject = resolveCloudProjectForUser(project, userId);
          if (!cloudProject) continue;
          await firebaseService.saveProject(cloudProject, userId);
        }
        syncedCount++;
      } catch (err: any) {
        errors.push(`Failed to sync ${project.title}: ${err.message || String(err)}`);
      }
    }

    return { syncedCount, errors };
  },

  /**
   * Fetches projects stored in Cloud Database and merges them with local projects
   */
  async fetchCloudProjects(userId: string): Promise<Project[]> {
    try {
      const useFirebase = Boolean(firebaseAuth.currentUser && firebaseAuth.currentUser.uid === userId);
      const cloudProjects = useFirebase
        ? await firebaseService.getUserProjects(userId)
        : supabaseService.isConfigured()
        ? await supabaseService.getUserProjects(userId)
        : await firebaseService.getUserProjects(userId);

      const ownedSet = new Set<string>((cloudProjects || []).map((p) => p.id));
      if (useFirebase) {
        ownedCloudIdsByUser.set(userId, ownedSet);
      }

      const localProjects = storageService.getProjects();
      const map = new Map<string, Project>();

      if (cloudProjects && cloudProjects.length > 0) {
        cloudProjects.forEach((p) => map.set(p.id, p));
      }

      const toUpload: Project[] = [];
      localProjects.forEach((p) => {
        if (useFirebase && isStarterProjectId(p.id)) {
          const scopedId = getScopedStarterId(p.id, userId);
          const existingOwned = map.get(p.id) || map.get(scopedId);

          if (!existingOwned) {
            // Keep untouched starter templates local-only to prevent collisions & wasted writes
            if (isUntouchedStarterProject(p)) {
              map.set(p.id, p);
              return;
            }
            const scopedProj = { ...p, id: scopedId };
            map.set(scopedProj.id, scopedProj);
            toUpload.push(scopedProj);
            return;
          }

          if (!isUntouchedStarterProject(p) && p.updatedAt && p.updatedAt > (existingOwned.updatedAt || 0)) {
            const targetProj = existingOwned.id === p.id ? p : { ...p, id: existingOwned.id };
            map.set(targetProj.id, targetProj);
            toUpload.push(targetProj);
          }
          return;
        }

        const existing = map.get(p.id);
        if (!existing || (p.updatedAt && p.updatedAt > (existing.updatedAt || 0))) {
          map.set(p.id, p);
          toUpload.push(p);
        }
      });

      const merged = Array.from(map.values());
      if (merged.length > 0) {
        storageService.saveProjects(merged);
      }

      for (const proj of toUpload) {
        if (useFirebase) {
          firebaseService.saveProject(proj, userId)
            .then(() => {
              ownedSet.add(proj.id);
            })
            .catch(() => {});
        } else if (supabaseService.isConfigured()) {
          supabaseService.saveProject(proj, userId).catch(() => {});
        }
      }

      return merged;
    } catch (err) {
      console.warn('Could not fetch cloud projects:', err);
    }
    return storageService.getProjects();
  }
};
