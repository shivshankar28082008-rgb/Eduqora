import { ConsoleOutputMessage } from '../types';
import { resolveWebProject, VirtualFile, MissingFileDiagnostic } from './virtualFsResolver';
import { checkBackendHealth, getApiEndpoints, HealthCheckResult } from './apiConfig';

let isSqlDbInitialized = false;
let alasqlPromise: Promise<any> | null = null;

async function getAlasql(): Promise<any> {
  if (!alasqlPromise) {
    alasqlPromise = import('alasql').then((mod) => mod.default || mod);
  }
  return alasqlPromise;
}

export async function initSqlDatabase(): Promise<void> {
  if (isSqlDbInitialized) return;
  try {
    const alasql = await getAlasql();
    alasql(`
      CREATE TABLE IF NOT EXISTS students (
        id INT PRIMARY KEY,
        student_id INT,
        name STRING,
        email STRING,
        track STRING,
        course STRING,
        xp INT,
        joined_date STRING
      );
      
      CREATE TABLE IF NOT EXISTS courses (
        id INT PRIMARY KEY,
        course_id INT,
        title STRING,
        course_title STRING,
        language STRING,
        difficulty STRING,
        lessons_count INT
      );
      
      CREATE TABLE IF NOT EXISTS enrollments (
        id INT PRIMARY KEY,
        enrollment_id INT,
        student_id INT,
        course_id INT,
        score INT,
        grade INT,
        status STRING
      );

      CREATE TABLE IF NOT EXISTS employees (
        id INT PRIMARY KEY,
        name STRING,
        department STRING,
        role STRING,
        salary INT
      );
    `);

    alasql(`
      DELETE FROM students;
      DELETE FROM courses;
      DELETE FROM enrollments;
      DELETE FROM employees;

      INSERT INTO students VALUES 
        (1, 1, 'Aarav Sharma', 'aarav@codevaible.dev', 'Full-Stack', 'Full-Stack', 1250, '2026-01-10'),
        (2, 2, 'Maya Chen', 'maya@codevaible.dev', 'Frontend', 'Frontend', 980, '2026-01-14'),
        (3, 3, 'Liam Patel', 'liam@codevaible.dev', 'Backend', 'Backend', 1420, '2026-02-01'),
        (4, 4, 'Sofia Rossi', 'sofia@codevaible.dev', 'Data & SQL', 'Data & SQL', 810, '2026-02-18'),
        (5, 5, 'Jordan Lee', 'jordan@codevaible.dev', 'Systems', 'Systems', 1150, '2026-02-25');

      INSERT INTO courses VALUES
        (101, 101, 'HTML5 Foundations', 'HTML5 Foundations', 'HTML', 'Beginner', 20),
        (102, 102, 'Modern CSS & Flexbox', 'Modern CSS & Flexbox', 'CSS', 'Beginner', 18),
        (103, 103, 'JavaScript ES6+ Deep Dive', 'JavaScript ES6+ Deep Dive', 'JavaScript', 'Intermediate', 22),
        (104, 104, 'Python Automation & Logic', 'Python Automation & Logic', 'Python', 'Beginner', 16),
        (105, 105, 'Relational SQL & Database Design', 'Relational SQL & Database Design', 'SQL', 'Beginner', 15);

      INSERT INTO enrollments VALUES
        (1001, 1001, 1, 101, 95, 95, 'Completed'),
        (1002, 1002, 1, 103, 88, 88, 'In Progress'),
        (1003, 1003, 2, 102, 92, 92, 'Completed'),
        (1004, 1004, 3, 104, 96, 96, 'Completed'),
        (1005, 1005, 4, 105, 90, 90, 'Completed'),
        (1006, 1006, 5, 103, 78, 78, 'In Progress');

      INSERT INTO employees VALUES
        (1, 'Sarah Connor', 'Engineering', 'Lead Architect', 125000),
        (2, 'Bruce Wayne', 'Management', 'Director', 160000),
        (3, 'Clark Kent', 'Communications', 'Content Editor', 85000),
        (4, 'Diana Prince', 'Security', 'SecOps Engineer', 115000);
    `);

    isSqlDbInitialized = true;
  } catch (err) {
    console.warn('SQL database initialization notice:', err);
  }
}

export interface ExecutionResult {
  success: boolean;
  messages: ConsoleOutputMessage[];
  sqlResult?: {
    columns: string[];
    rows: any[];
    affectedRows?: number;
    executionTimeMs?: number;
  };
  compiledHtml?: string;
  runtimeError?: string;
  executionId?: string;
  missingFiles?: MissingFileDiagnostic[];
  exitCode?: number;
  executionTimeMs?: number;
}

export interface BackendExecutionPayload {
  language: string;
  code: string;
  stdin?: string;
  files?: Array<{ name: string; content: string }>;
}

export const executionService = {
  /**
   * Bundles HTML, CSS, and JS using the Virtual File System Resolver.
   * Resolves relative paths, <link rel="stylesheet">, <script src="...">,
   * local assets, and attaches an execution-scoped diagnostic interceptor.
   */
  bundleWebProject(files: VirtualFile[], executionId?: string): ExecutionResult {
    const execId = executionId || `exec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const resolution = resolveWebProject(files, execId);

    const messages: ConsoleOutputMessage[] = [];

    // Report missing files as standardized diagnostic errors
    if (resolution.missingFiles.length > 0) {
      resolution.missingFiles.forEach((mf, i) => {
        messages.push({
          id: `err-missing-${execId}-${i}`,
          type: 'error',
          text: mf.formattedMessage,
          file: mf.referencedBy,
          timestamp: new Date().toLocaleTimeString(),
        });
      });
    }

    return {
      success: resolution.missingFiles.length === 0,
      messages,
      compiledHtml: resolution.compiledHtml,
      executionId: execId,
      missingFiles: resolution.missingFiles,
    };
  },

  /**
   * Real Compiler and Process Runner
   * Uses GCC, G++, OpenJDK, Python 3, or PHP CLI on the backend with process isolation,
   * stdin support, and 5-second timeout protection.
   */
  async executeBackendLanguage(payload: BackendExecutionPayload): Promise<ExecutionResult> {
    const { language, code, stdin = '', files = [] } = payload;
    const startTime = Date.now();
    const lang = language.toLowerCase();

    // 1. Health check verification before execution (Requirement 14 & 15)
    const health = await checkBackendHealth(2500);
    if (!health.ok) {
      return {
        success: false,
        messages: [{
          id: `offline-${Date.now()}`,
          type: 'error',
          text: 'Backend service is offline. Start the backend service and try again.',
          timestamp: new Date().toLocaleTimeString(),
        }],
        runtimeError: 'Backend service is offline. Start the backend service and try again.',
      };
    }

    // 2. Dispatch execution using resolved API endpoints
    const { executeEndpoints } = getApiEndpoints();
    let response: Response | null = null;
    let lastNetworkError: any = null;

    for (const apiUrl of executeEndpoints) {
      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            language: lang,
            code,
            stdin,
            files,
          }),
        });

        // If endpoint is not found (404), try next candidate URL
        if (res.status === 404 && apiUrl !== executeEndpoints[executeEndpoints.length - 1]) {
          continue;
        }

        response = res;
        break;
      } catch (err: any) {
        lastNetworkError = err;
        // Continue trying next candidate endpoint
      }
    }

    if (!response) {
      return {
        success: false,
        messages: [{
          id: `net-err-${Date.now()}`,
          type: 'error',
          text: `Backend Communication Error: Unable to complete execution request (${lastNetworkError?.message || 'Connection failed'}). Check backend service status.`,
          timestamp: new Date().toLocaleTimeString(),
        }],
        runtimeError: lastNetworkError?.message || 'Connection failed',
      };
    }

    try {
      if (!response.ok) {
        const errText = await response.text();
        return {
          success: false,
          messages: [{
            id: `err-${Date.now()}`,
            type: 'error',
            text: `Server Execution Error (${response.status}): ${errText || response.statusText}`,
            timestamp: new Date().toLocaleTimeString(),
          }],
          runtimeError: errText,
        };
      }

      const data = await response.json();
      const messages: ConsoleOutputMessage[] = [];

      // Process compiler/runtime errors
      if (!data.success) {
        let errorTitle = data.errorType || (lang === 'c' || lang === 'cpp' ? 'Compilation Error' : 'Runtime Error');
        let errorText = '';

        if (data.stderr && data.stderr.trim().length > 0) {
          const trimmedStderr = data.stderr.trim();
          if (
            trimmedStderr.toLowerCase().startsWith('c compiler is not installed') ||
            trimmedStderr.toLowerCase().startsWith('c++ compiler is not installed') ||
            trimmedStderr.toLowerCase().startsWith('php runtime unavailable') ||
            trimmedStderr.toLowerCase().startsWith('php cli interpreter is not installed') ||
            trimmedStderr.toLowerCase().startsWith('python 3 interpreter is not installed') ||
            trimmedStderr.toLowerCase().startsWith('java compiler') ||
            trimmedStderr.toLowerCase().startsWith('compilation error')
          ) {
            errorText = trimmedStderr;
          } else {
            errorText = `${errorTitle}:\n${trimmedStderr}`;
          }
        } else if (data.errorDetails && data.errorDetails.message) {
          const file = data.errorDetails.file || (lang === 'c' ? 'main.c' : (lang === 'cpp' ? 'main.cpp' : 'script'));
          const line = data.errorDetails.line;
          errorText = `${errorTitle}\nFile: ${file}${line ? `\nLine: ${line}` : ''}\nMessage: ${data.errorDetails.message}`;
        } else {
          errorText = `${errorTitle}: Process exited with status code ${data.exitCode}`;
        }

        messages.push({
          id: `err-${Date.now()}`,
          type: 'error',
          text: errorText,
          file: data.errorDetails?.file,
          line: data.errorDetails?.line,
          column: data.errorDetails?.column,
          timestamp: new Date().toLocaleTimeString(),
        });
      }

      // Process standard output lines
      if (data.stdout && data.stdout.trim().length > 0) {
        const lines = data.stdout.split('\n');
        lines.forEach((line: string, idx: number) => {
          // If the last line is empty due to trailing newline, skip it
          if (idx === lines.length - 1 && line === '') return;
          messages.push({
            id: `out-${Date.now()}-${idx}`,
            type: 'log',
            text: line,
            timestamp: new Date().toLocaleTimeString(),
          });
        });
      }

      // Process standard error warnings (if process succeeded but produced stderr output)
      if (data.success && data.stderr && data.stderr.trim().length > 0) {
        const errLines = data.stderr.split('\n');
        errLines.forEach((line: string, idx: number) => {
          if (idx === errLines.length - 1 && line === '') return;
          messages.push({
            id: `warn-${Date.now()}-${idx}`,
            type: 'warn',
            text: line,
            timestamp: new Date().toLocaleTimeString(),
          });
        });
      }

      // If program executed with no output and success
      if (data.success && messages.length === 0) {
        messages.push({
          id: `info-${Date.now()}`,
          type: 'info',
          text: `Program finished with exit code 0 (${data.executionTimeMs || Date.now() - startTime}ms).`,
          timestamp: new Date().toLocaleTimeString(),
        });
      }

      return {
        success: data.success,
        messages,
        runtimeError: !data.success ? data.stderr || 'Execution failed' : undefined,
        exitCode: typeof data.exitCode === 'number' ? data.exitCode : (data.success ? 0 : 1),
        executionTimeMs: data.executionTimeMs || (Date.now() - startTime),
      };
    } catch (parseErr: any) {
      return {
        success: false,
        messages: [{
          id: `parse-err-${Date.now()}`,
          type: 'error',
          text: `Backend Response Processing Error: ${parseErr.message || String(parseErr)}`,
          timestamp: new Date().toLocaleTimeString(),
        }],
        runtimeError: parseErr.message,
      };
    }
  },

  /**
   * Wrapper for Python execution (calls real Python 3 on the backend)
   */
  async executePython(code: string, stdin: string = '', files?: Array<{ name: string; content: string }>): Promise<ExecutionResult> {
    return this.executeBackendLanguage({
      language: 'python',
      code,
      stdin,
      files,
    });
  },

  /**
   * Wrapper for compiled languages: C, C++, Java, PHP (calls GCC, G++, OpenJDK, PHP CLI on backend)
   */
  async executeCompiledLanguage(
    language: string,
    code: string,
    stdin: string = '',
    files?: Array<{ name: string; content: string }>
  ): Promise<ExecutionResult> {
    return this.executeBackendLanguage({
      language,
      code,
      stdin,
      files,
    });
  },

  /**
   * Probes backend health and compiler availability
   */
  async checkHealth(): Promise<HealthCheckResult> {
    return checkBackendHealth();
  },

  /**
   * In-Browser Relational SQL Engine with AlaSQL
   * Supports SELECT, INSERT, UPDATE, DELETE, JOIN, GROUP BY, ORDER BY, aggregate functions.
   */
  async executeSql(queryText: string): Promise<ExecutionResult> {
    await initSqlDatabase();
    const alasql = await getAlasql();
    const startTime = performance.now();
    const messages: ConsoleOutputMessage[] = [];

    const cleanQuery = queryText.trim();
    if (!cleanQuery) {
      messages.push({
        id: 'm-empty',
        type: 'warn',
        text: 'Query input is empty. Write an SQL statement (e.g., SELECT * FROM students;) and click Run.',
        timestamp: new Date().toLocaleTimeString(),
      });
      return {
        success: true,
        messages,
        sqlResult: { columns: [], rows: [] },
      };
    }

    try {
      const res = alasql(cleanQuery);
      const executionTimeMs = Math.round((performance.now() - startTime) * 100) / 100;

      // Handle multi-statement results
      if (Array.isArray(res)) {
        if (res.length > 0 && Array.isArray(res[0])) {
          let tabularRes: any[] | null = null;
          let affectedTotal = 0;

          res.forEach((subRes, idx) => {
            if (Array.isArray(subRes)) {
              tabularRes = subRes;
              messages.push({
                id: `m-${idx}-${Date.now()}`,
                type: 'log',
                text: `Query #${idx + 1} OK: ${subRes.length} row(s) returned (${executionTimeMs}ms).`,
                timestamp: new Date().toLocaleTimeString(),
              });
            } else if (typeof subRes === 'number') {
              affectedTotal += subRes;
              messages.push({
                id: `m-${idx}-${Date.now()}`,
                type: 'log',
                text: `Query #${idx + 1} OK: ${subRes} row(s) affected (${executionTimeMs}ms).`,
                timestamp: new Date().toLocaleTimeString(),
              });
            }
          });

          if (tabularRes && tabularRes.length > 0 && typeof tabularRes[0] === 'object') {
            const columns = Object.keys(tabularRes[0]);
            return {
              success: true,
              messages,
              sqlResult: {
                columns,
                rows: tabularRes,
                affectedRows: affectedTotal,
                executionTimeMs,
              },
            };
          } else {
            messages.push({
              id: 'm-ok-' + Date.now(),
              type: 'success',
              text: `All statements executed successfully (${affectedTotal} affected rows, ${executionTimeMs}ms).`,
              timestamp: new Date().toLocaleTimeString(),
            });
            return {
              success: true,
              messages,
              sqlResult: {
                columns: ['Status', 'Affected Rows', 'Execution Time'],
                rows: [{ Status: 'SUCCESS', 'Affected Rows': affectedTotal, 'Execution Time': `${executionTimeMs}ms` }],
                affectedRows: affectedTotal,
                executionTimeMs,
              },
            };
          }
        }

        // Standard single SELECT result
        if (res.length > 0 && typeof res[0] === 'object' && !Array.isArray(res[0])) {
          const columns = Object.keys(res[0]);
          messages.push({
            id: 'm-' + Date.now(),
            type: 'log',
            text: `Query OK: ${res.length} row(s) returned (${executionTimeMs}ms).`,
            timestamp: new Date().toLocaleTimeString(),
          });
          return {
            success: true,
            messages,
            sqlResult: {
              columns,
              rows: res,
              executionTimeMs,
            },
          };
        } else {
          // 0 rows returned
          messages.push({
            id: 'm-empty-' + Date.now(),
            type: 'log',
            text: `Query OK: 0 rows returned (Empty set, ${executionTimeMs}ms).`,
            timestamp: new Date().toLocaleTimeString(),
          });
          return {
            success: true,
            messages,
            sqlResult: {
              columns: [],
              rows: [],
              executionTimeMs,
            },
          };
        }
      } else if (typeof res === 'number') {
        // DML like INSERT, UPDATE, DELETE
        messages.push({
          id: 'm-res-' + Date.now(),
          type: 'log',
          text: `Query OK: ${res} row(s) affected (${executionTimeMs}ms).`,
          timestamp: new Date().toLocaleTimeString(),
        });
        return {
          success: true,
          messages,
          sqlResult: {
            columns: ['Status', 'Rows Affected', 'Execution Time'],
            rows: [{ Status: 'SUCCESS', 'Rows Affected': res, 'Execution Time': `${executionTimeMs}ms` }],
            affectedRows: res,
            executionTimeMs,
          },
        };
      } else {
        messages.push({
          id: 'm-res-' + Date.now(),
          type: 'log',
          text: `Query completed: ${JSON.stringify(res)} (${executionTimeMs}ms)`,
          timestamp: new Date().toLocaleTimeString(),
        });
        return {
          success: true,
          messages,
          sqlResult: {
            columns: ['Result'],
            rows: [{ Result: String(res) }],
            executionTimeMs,
          },
        };
      }
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      messages.push({
        id: 'm-err-' + Date.now(),
        type: 'error',
        text: 'SQL Syntax Error: ' + errMsg,
        timestamp: new Date().toLocaleTimeString(),
      });
      return {
        success: false,
        messages,
        runtimeError: errMsg,
      };
    }
  },

  /**
   * Real-time Interactive Streaming Execution over WebSocket.
   * Connects xterm.js terminal directly to real GCC/G++/OpenJDK/Python processes.
   */
  executeStreamingLanguage: (
    language: string,
    code: string,
    handlers: {
      onChunk?: (text: string, type: 'stdout' | 'stderr' | 'info' | 'error') => void;
      onStatus?: (status: string) => void;
      onExit?: (exitCode: number, executionTimeMs: number, success: boolean) => void;
      onError?: (error: string) => void;
    },
    initialStdin: string = '',
    files: Array<{ name: string; content: string }> = []
  ) => {
    let ws: WebSocket | null = null;
    let closed = false;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const pathLower = window.location.pathname.toLowerCase();
    const isCodevaible = pathLower.startsWith('/codevaible');
    const isEduqora = pathLower.startsWith('/eduqora');
    const prefix = isCodevaible ? '/Codevaible' : (isEduqora ? '/Eduqora' : '');
    const wsUrl = `${protocol}//${host}${prefix}/api/ws/execute`;

    try {
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (closed || !ws) return;
        ws.send(JSON.stringify({
          type: 'start',
          language,
          code,
          stdin: initialStdin,
          files,
        }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'stdout') {
            handlers.onChunk?.(msg.data, 'stdout');
          } else if (msg.type === 'stderr') {
            handlers.onChunk?.(msg.data, 'stderr');
          } else if (msg.type === 'status') {
            handlers.onStatus?.(msg.message || msg.status);
          } else if (msg.type === 'exit') {
            handlers.onExit?.(msg.exitCode, msg.executionTimeMs, msg.success);
          } else if (msg.type === 'error') {
            handlers.onChunk?.(`\r\n\x1b[31m[Execution Error]: ${msg.message}\x1b[0m\r\n`, 'error');
            handlers.onError?.(msg.message);
            handlers.onExit?.(1, 0, false);
          }
        } catch (err: any) {
          handlers.onChunk?.(`\r\n\x1b[31m[Output Parser Error]: ${err.message}\x1b[0m\r\n`, 'error');
        }
      };

      ws.onerror = () => {
        if (!closed) {
          handlers.onError?.('WebSocket communication error');
        }
      };

      ws.onclose = () => {
        // Closed
      };
    } catch (err: any) {
      handlers.onError?.(err.message || 'Failed to initialize WebSocket');
    }

    return {
      sendStdin: (data: string) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stdin', data }));
        }
      },
      kill: () => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'kill' }));
        }
      },
      close: () => {
        closed = true;
        if (ws) {
          try {
            ws.close();
          } catch {}
          ws = null;
        }
      },
    };
  },
};

/**
 * Translates raw compiler/runtime errors into plain-language recovery guidance
 * (Nielsen Heuristic #9: help users recognize, diagnose, and recover from errors).
 */
export function getFriendlyErrorHint(errorText: string, language?: string): string {
  const msg = (errorText || '').toLowerCase();
  const lang = (language || '').toLowerCase();

  if (msg.includes('missing') || msg.includes('not found in project') || msg.includes('cannot find file')) {
    return 'Check that the filename inside your <link> or <script> tag matches the exact name and spelling in the Explorer file list.';
  }
  if (msg.includes('referenceerror') || msg.includes('is not defined')) {
    return 'Declare the variable with let or const before using it, and double-check spelling and uppercase/lowercase letters.';
  }
  if (msg.includes('cannot read properties of null') || msg.includes('cannot read property') || msg.includes('is null')) {
    return 'An element selector returned null. Make sure the element ID in document.getElementById(...) matches your HTML and the script runs after the element.';
  }
  if (msg.includes('syntaxerror') || msg.includes('unexpected token') || msg.includes('unexpected end of input')) {
    return 'Look for a missing closing brace }, parenthesis ), semicolon, or an unclosed quote (" or \') near that line.';
  }
  if (lang === 'sql' || msg.includes('sql syntax') || msg.includes('parse error')) {
    if (msg.includes('does not exist') || msg.includes('no such table')) {
      return 'Check the table name spelling. Built-in sample tables are: students, courses, enrollments, and employees.';
    }
    if (msg.includes('column')) {
      return 'Verify your column names match the table schema and wrap text values in single quotes (for example, WHERE track = \'Frontend\').';
    }
    return 'Check SQL clause order (SELECT ... FROM ... WHERE ... ORDER BY), commas between column names, and closing semicolons.';
  }
  if (msg.includes('indentationerror')) {
    return 'Python requires consistent indentation (2 or 4 spaces) inside functions, loops, and if-statements.';
  }
  if (msg.includes('nameerror')) {
    return 'Define the variable or function above where it is called, and verify exact spelling.';
  }
  if (msg.includes("expected ';'") || msg.includes('expected `;`')) {
    return 'Add a missing semicolon ; at the end of the statement right above the reported line.';
  }
  if (msg.includes('offline') || msg.includes('connection failed') || msg.includes('not installed')) {
    return 'HTML, CSS, JavaScript, and SQL run directly in your browser. Server-compiled languages require the backend compiler runtime to be online.';
  }
  return 'Inspect the line and symbol mentioned above, fix any syntax typo, and click Run again to re-test.';
}
