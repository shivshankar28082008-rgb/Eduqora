/**
 * Codevaible Dynamic SEO & Metadata Manager
 * Updates document title, meta descriptions, robots directives, canonical URL,
 * OpenGraph, Twitter cards, and BreadcrumbList + page Schema.org JSON-LD upon route transitions.
 */

const PRIMARY_ORIGIN = 'https://codevaible.in';
const SOCIAL_IMAGE_PATH = '/assets/aistudio/51df364f-7587-436e-8c6e-7cd13ccd11f6_f68bf07f.jpg';

export function toCrawlableHref(route: string): string {
  const clean = route.replace(/^#\/?/, '').replace(/^\//, '');
  let base = '/';
  try {
    const rawBase = (import.meta as any).env?.BASE_URL || '/';
    if (rawBase && rawBase !== './' && rawBase !== '.') {
      base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    }
  } catch {}
  return clean ? `${base}${clean}` : base;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface PageMetadata {
  title: string;
  description: string;
  canonicalPath?: string;
  canonicalUrl?: string;
  socialImage?: string;
  keywords?: string;
  ogType?: 'website' | 'article';
  noindex?: boolean;
  breadcrumbs?: BreadcrumbItem[];
  schema?: Record<string, unknown>;
}

function resolveCanonicalOrigin(): string {
  if (typeof window === 'undefined' || !window.location?.origin) {
    return PRIMARY_ORIGIN;
  }
  const hostname = window.location.hostname?.toLowerCase() || '';
  if (hostname === 'codevaible.in' || hostname === 'www.codevaible.in') {
    return PRIMARY_ORIGIN;
  }
  return window.location.origin;
}

function formatSlugTitle(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function updatePageSEO(metadata: PageMetadata): void {
  if (typeof document === 'undefined') return;

  // 1. Title
  document.title = metadata.title;

  const updateMetaName = (name: string, content: string) => {
    let el = document.querySelector(`meta[name="${name}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('name', name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const updateMetaProperty = (property: string, content: string) => {
    let el = document.querySelector(`meta[property="${property}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute('property', property);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  // 2. Meta description
  updateMetaName('description', metadata.description);

  // 3. Meta keywords
  if (metadata.keywords) {
    updateMetaName('keywords', metadata.keywords);
  }

  // 4. Robots & Googlebot directives (noindex private pages, full index on public pages)
  const robotsValue = metadata.noindex
    ? 'noindex, nofollow'
    : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';
  updateMetaName('robots', robotsValue);
  updateMetaName('googlebot', robotsValue);

  // 5. Canonical URL
  const origin = resolveCanonicalOrigin();
  const rawPath = metadata.canonicalPath || '/';
  const normalizedPath = rawPath === '/' ? '/' : (rawPath.startsWith('/') ? rawPath : `/${rawPath}`);
  const canonicalUrl = metadata.canonicalUrl?.trim() || `${origin}${normalizedPath}`;
  const rawSocial = metadata.socialImage?.trim();
  const absoluteOgImage = rawSocial
    ? rawSocial.startsWith('http')
      ? rawSocial
      : `${origin}${rawSocial.startsWith('/') ? rawSocial : `/${rawSocial}`}`
    : `${origin}${SOCIAL_IMAGE_PATH}`;

  let canonicalLink = document.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);

  // 6. OpenGraph Tags
  updateMetaProperty('og:site_name', 'Codevaible');
  updateMetaProperty('og:title', metadata.title);
  updateMetaProperty('og:description', metadata.description);
  updateMetaProperty('og:url', canonicalUrl);
  updateMetaProperty('og:type', metadata.ogType || 'website');
  updateMetaProperty('og:image', absoluteOgImage);
  updateMetaProperty('og:image:secure_url', absoluteOgImage);
  updateMetaProperty('og:image:alt', metadata.title);

  // 7. Twitter / X Card Tags
  updateMetaName('twitter:card', 'summary_large_image');
  updateMetaName('twitter:title', metadata.title);
  updateMetaName('twitter:description', metadata.description);
  updateMetaName('twitter:image', absoluteOgImage);
  updateMetaName('twitter:image:alt', metadata.title);
  updateMetaName('twitter:url', canonicalUrl);

  // 8. Dynamic JSON-LD Structured Data (Page Schema + BreadcrumbList)
  const graphItems: Array<Record<string, unknown>> = [];

  if (metadata.schema) {
    graphItems.push(metadata.schema);
  }

  if (metadata.breadcrumbs && metadata.breadcrumbs.length > 0) {
    graphItems.push({
      '@type': 'BreadcrumbList',
      'itemListElement': metadata.breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        'position': index + 1,
        'name': crumb.name,
        'item': `${origin}${crumb.path.startsWith('/') ? crumb.path : `/${crumb.path}`}`,
      })),
    });
  }

  const existingScript = document.getElementById('route-schema');
  if (graphItems.length > 0) {
    const payload =
      graphItems.length === 1
        ? { '@context': 'https://schema.org', ...graphItems[0] }
        : { '@context': 'https://schema.org', '@graph': graphItems };
    const jsonString = JSON.stringify(payload);
    if (existingScript) {
      existingScript.textContent = jsonString;
    } else {
      const script = document.createElement('script');
      script.id = 'route-schema';
      script.type = 'application/ld+json';
      script.textContent = jsonString;
      document.head.appendChild(script);
    }
  } else if (existingScript) {
    existingScript.remove();
  }
}

/**
 * Returns optimized metadata, breadcrumbs, and Schema.org structured data for any route
 */
export function getRouteMetadata(pathParts: string[]): PageMetadata {
  if (pathParts.length === 0) {
    return {
      title: 'Codevaible – Interactive Coding Lab, HTML5 & DSA Platform',
      description: 'Learn HTML, CSS, JavaScript, Python, SQL, and DSA with interactive lessons, live Code Lab compiler, and real-world projects on Codevaible.',
      canonicalPath: '/',
      keywords: 'Codevaible, coding learning lab, learn HTML5 CSS3, online code editor, live HTML compiler, DSA visualizer, coding projects',
      ogType: 'website',
      breadcrumbs: [{ name: 'Home', path: '/' }],
      schema: {
        '@type': 'CollectionPage',
        'name': 'Codevaible Coding Learning Lab',
        'url': `${PRIMARY_ORIGIN}/`,
        'description': 'Interactive coding education platform featuring structured courses, a browser-based Code Lab compiler, visual DSA guides, and coding games.',
        'mainEntity': {
          '@type': 'ItemList',
          'itemListElement': [
            { '@type': 'ListItem', 'position': 1, 'name': 'Code Lab IDE', 'url': `${PRIMARY_ORIGIN}/code-lab` },
            { '@type': 'ListItem', 'position': 2, 'name': 'Interactive Courses', 'url': `${PRIMARY_ORIGIN}/learn` },
            { '@type': 'ListItem', 'position': 3, 'name': 'HTML5 Reference', 'url': `${PRIMARY_ORIGIN}/html-reference` },
            { '@type': 'ListItem', 'position': 4, 'name': 'DSA Visualizer', 'url': `${PRIMARY_ORIGIN}/dsa` },
            { '@type': 'ListItem', 'position': 5, 'name': 'AI Coding Agent', 'url': `${PRIMARY_ORIGIN}/ai-agent` },
            { '@type': 'ListItem', 'position': 6, 'name': 'Game Zone', 'url': `${PRIMARY_ORIGIN}/game-zone` },
          ],
        },
      },
    };
  }

  const primary = pathParts[0].toLowerCase();

  switch (primary) {
    case 'learn':
    case 'languages': {
      if (pathParts.length === 1) {
        return {
          title: 'Interactive Coding Courses & Tracks | Codevaible',
          description: 'Explore structured programming tracks in HTML5, CSS3, JavaScript, Python, SQL, C, C++, and Java with interactive lessons on Codevaible.',
          canonicalPath: '/learn',
          keywords: 'coding courses, learn python, learn javascript, html5 course, css3 tutorial, c++ tutorial, codevaible',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Learn Tracks', path: '/learn' },
          ],
          schema: {
            '@type': 'CollectionPage',
            'name': 'Codevaible Interactive Programming Tracks',
            'description': 'Beginner-to-advanced hands-on coding curriculum with interactive lessons and live code execution.',
            'mainEntity': {
              '@type': 'Course',
              'name': 'Full-Stack & Core Programming Curriculum',
              'description': 'Structured coding tracks covering HTML5, CSS3, JavaScript, Python, SQL, C, C++, Java, and PHP.',
              'provider': {
                '@type': 'EducationalOrganization',
                'name': 'Codevaible',
                'url': `${PRIMARY_ORIGIN}/`,
              },
            },
          },
        };
      }

      const langSlug = pathParts[1].toLowerCase();
      const langLabel = langSlug === 'cpp' ? 'C++' : langSlug === 'csharp' ? 'C#' : langSlug.toUpperCase();

      if (pathParts.length >= 3) {
        const lessonTitle = formatSlugTitle(pathParts[2]);
        return {
          title: `${lessonTitle} (${langLabel}) | Codevaible`,
          description: `Master ${lessonTitle} in ${langLabel} with clear explanations, syntax breakdown, interactive Code Lab practice, and real examples on Codevaible.`,
          canonicalPath: `/learn/${langSlug}/${pathParts[2]}`,
          keywords: `${lessonTitle}, ${langSlug} tutorial, learn ${langSlug}, codevaible ${langSlug}`,
          ogType: 'article',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'Learn', path: '/learn' },
            { name: langLabel, path: `/learn/${langSlug}` },
            { name: lessonTitle, path: `/learn/${langSlug}/${pathParts[2]}` },
          ],
          schema: {
            '@type': 'LearningResource',
            'name': `${lessonTitle} — ${langLabel}`,
            'learningResourceType': 'Interactive Tutorial',
            'educationalLevel': 'Beginner to Advanced',
            'provider': {
              '@type': 'EducationalOrganization',
              'name': 'Codevaible',
            },
          },
        };
      }

      return {
        title: `${langLabel} Programming Course & Practice | Codevaible`,
        description: `Learn ${langLabel} from basics to advanced concepts with step-by-step explanations, code examples, and practice challenges on Codevaible.`,
        canonicalPath: `/learn/${langSlug}`,
        keywords: `${langSlug} tutorial, learn ${langSlug}, ${langSlug} syntax, coding practice, codevaible`,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Learn', path: '/learn' },
          { name: langLabel, path: `/learn/${langSlug}` },
        ],
        schema: {
          '@type': 'Course',
          'name': `${langLabel} Programming Track`,
          'description': `Complete ${langLabel} coding course with interactive lessons and live exercises.`,
          'provider': {
            '@type': 'EducationalOrganization',
            'name': 'Codevaible',
            'url': `${PRIMARY_ORIGIN}/`,
          },
        },
      };
    }

    case 'html-reference':
    case 'html-tags':
    case 'tags': {
      const tagSlug = pathParts[1]?.toLowerCase();
      if (tagSlug) {
        return {
          title: `<${tagSlug}> HTML5 Tag Guide & Examples | Codevaible`,
          description: `Learn the HTML <${tagSlug}> tag with syntax examples, supported attributes, accessibility tips, and live Code Lab preview on Codevaible.`,
          canonicalPath: `/html-reference/${tagSlug}`,
          keywords: `${tagSlug} html tag, html5 ${tagSlug}, html reference, web development tags`,
          ogType: 'article',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'HTML Reference', path: '/html-reference' },
            { name: `<${tagSlug}>`, path: `/html-reference/${tagSlug}` },
          ],
          schema: {
            '@type': 'TechArticle',
            'headline': `HTML5 <${tagSlug}> Element Reference & Live Examples`,
            'description': `Complete syntax, attributes, and interactive preview for the <${tagSlug}> HTML tag.`,
          },
        };
      }

      return {
        title: 'HTML5 Reference & Tag Guide | Codevaible',
        description: 'Comprehensive HTML5 tag directory with syntax examples, attribute guides, accessibility notes, and live Code Lab previews on Codevaible.',
        canonicalPath: '/html-reference',
        keywords: 'html reference, html5 tags, html cheatsheet, semantic html tags, html attributes, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'HTML Reference', path: '/html-reference' },
        ],
        schema: {
          '@type': 'TechArticle',
          'headline': 'HTML5 Complete Tag Directory & Reference Guide',
          'description': 'Exhaustive reference for modern HTML5 elements and attributes with live preview examples.',
        },
      };
    }

    case 'html-practice':
    case 'practice':
      return {
        title: 'HTML, CSS & JS Practice Studio | Codevaible',
        description: 'Interactive HTML5, CSS3, and JavaScript practice workbench. Solve coding tasks and test responsive UI components with instant live rendering.',
        canonicalPath: '/html-practice',
        keywords: 'html practice, css sandbox, javascript playground, frontend exercises, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'HTML Practice', path: '/html-practice' },
        ],
        schema: {
          '@type': 'WebApplication',
          'name': 'Codevaible HTML & CSS Practice Studio',
          'applicationCategory': 'EducationalApplication',
          'operatingSystem': 'All',
          'description': 'Hands-on HTML5 and CSS3 coding challenges with automated DOM verification and live webpage preview.',
        },
      };

    case 'dsa': {
      const topicSlug = pathParts[1]?.toLowerCase();
      if (topicSlug) {
        const topicTitle = formatSlugTitle(topicSlug);
        return {
          title: `${topicTitle} — Visual DSA Guide | Codevaible`,
          description: `Understand ${topicTitle} visually with step-by-step HTML & JavaScript animations, time complexity breakdown, and runnable examples on Codevaible.`,
          canonicalPath: `/dsa/${topicSlug}`,
          keywords: `${topicTitle}, dsa visualizer, data structures, algorithms tutorial, codevaible`,
          ogType: 'article',
          breadcrumbs: [
            { name: 'Home', path: '/' },
            { name: 'DSA Visualizer', path: '/dsa' },
            { name: topicTitle, path: `/dsa/${topicSlug}` },
          ],
          schema: {
            '@type': 'TechArticle',
            'headline': `${topicTitle} — Interactive DSA Visualization`,
            'description': `Interactive visual walkthrough and code implementation for ${topicTitle}.`,
          },
        };
      }

      return {
        title: 'DSA Visualizer with HTML & Algorithms | Codevaible',
        description: 'Master Data Structures & Algorithms visually with step-by-step animated arrays, linked lists, stacks, trees, graphs, and sorting on Codevaible.',
        canonicalPath: '/dsa',
        keywords: 'dsa visualizer, data structures, algorithms tutorial, sorting animation, binary tree, dsa with html',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'DSA Visualizer', path: '/dsa' },
        ],
        schema: {
          '@type': 'TechArticle',
          'headline': 'Interactive Data Structures & Algorithms Visual Guide',
          'description': 'Visual learning for data structures and computer science algorithms powered by HTML & JavaScript.',
        },
      };
    }

    case 'dsa-questions':
    case 'dsa-qa':
    case 'questions':
    case 'interview-prep':
    case 'coding-challenges': {
      const qSlug = pathParts[1]?.toLowerCase();
      const qTitle = qSlug ? formatSlugTitle(qSlug) : '';
      return {
        title: qTitle
          ? `${qTitle} — DSA Solution | Codevaible`
          : 'DSA Interview Questions & Solutions | Codevaible',
        description: 'Practice top software engineering and DSA coding interview questions with step-by-step explanations, optimal complexity, and live solver on Codevaible.',
        canonicalPath: qSlug ? `/dsa-questions/${qSlug}` : '/dsa-questions',
        keywords: 'coding interview questions, dsa problems, algorithm challenges, time complexity, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'DSA Q&A', path: '/dsa-questions' },
          ...(qTitle ? [{ name: qTitle, path: `/dsa-questions/${qSlug}` }] : []),
        ],
        schema: {
          '@type': 'CollectionPage',
          'name': 'Codevaible DSA Interview Questions & Solver',
          'description': 'Curated Data Structures & Algorithms interview challenges with explanations and interactive solver.',
        },
      };
    }

    case 'code-lab':
    case 'code':
    case 'codelab':
    case 'live':
    case 'html-playground':
    case 'playground':
    case 'sandbox':
      return {
        title: 'Code Lab – Online HTML & CSS Editor | Codevaible',
        description: 'Write, preview, and build web pages in Codevaible Code Lab. Features VS Code Monaco editor, HTML5 Emmet snippets, auto-closing tags, and live preview.',
        canonicalPath: '/code-lab',
        keywords: 'online code editor, html css editor, code lab, online ide, live html preview, emmet editor, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Code Lab', path: '/code-lab' },
        ],
        schema: {
          '@type': 'SoftwareApplication',
          'name': 'Codevaible Code Lab IDE',
          'operatingSystem': 'Web Browser',
          'applicationCategory': 'DeveloperApplication',
          'description': 'Browser-based HTML and CSS code editor and live webpage preview IDE with Emmet support and auto-closing tags.',
          'offers': {
            '@type': 'Offer',
            'price': '0',
            'priceCurrency': 'USD',
          },
        },
      };

    case 'projects':
      return {
        title: 'Guided Real-World Coding Projects | Codevaible',
        description: 'Build real-world web apps, UI components, and portfolio projects with starter templates, multi-file Code Lab workspace, and live preview.',
        canonicalPath: '/projects',
        keywords: 'coding projects, portfolio projects, html css projects, frontend templates, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Projects', path: '/projects' },
        ],
        schema: {
          '@type': 'CollectionPage',
          'name': 'Codevaible Guided Coding Projects & Templates',
          'description': 'Hands-on web development project templates and personal project workspace.',
        },
      };

    case 'courses':
      return {
        title: 'Courses & Official Certificate Programs | Codevaible',
        description: 'Explore structured Codevaible courses with study notes, progress tracking, final examinations, and verifiable completion certificates.',
        canonicalPath: '/courses',
        keywords: 'codevaible courses, web development course, html css javascript course, coding certificate',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Courses', path: '/courses' },
        ],
        schema: {
          '@type': 'CollectionPage',
          'name': 'Codevaible Courses',
          'description': 'Structured courses with study notes, final examinations, and verifiable certificates.',
        },
      };

    case 'web-development-course':
    case 'webdev':
      return {
        title: 'Web Development Course (HTML, CSS & JavaScript) | Codevaible',
        description: 'Learn HTML, CSS and JavaScript from beginner to practical development with study notes, a 100-question final exam, and an official verifiable certificate.',
        canonicalPath: '/web-development-course',
        keywords: 'web development course, html css javascript course, web dev certificate, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Web Development Course', path: '/web-development-course' },
        ],
        schema: {
          '@type': 'Course',
          'name': 'Web Development Course',
          'description': 'Learn HTML, CSS and JavaScript from beginner to practical development with automatic completion certificate.',
          'provider': {
            '@type': 'EducationalOrganization',
            'name': 'Codevaible',
            'url': `${PRIMARY_ORIGIN}/`,
          },
        },
      };

    case 'verify':
      return {
        title: 'Verify Certificate | Codevaible',
        description: 'Verify the authenticity of any official Codevaible Web Development Course completion certificate.',
        canonicalPath: '/verify',
        noindex: true,
      };

    case 'quiz':
    case 'quizzes':
      return {
        title: 'Course-Wise Timed Coding & DSA Quizzes (30s) | Codevaible',
        description: 'Select HTML5, CSS3, JavaScript, Python, SQL, C, C++, Java, or DSA and solve timed 30-second conceptual questions with instant explanations and XP.',
        canonicalPath: '/quiz',
        keywords: 'programming quiz, html quiz, css quiz, javascript quiz, python quiz, sql quiz, dsa quiz, timed coding quiz, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Quizzes', path: '/quiz' },
        ],
        schema: {
          '@type': 'Quiz',
          'name': 'Codevaible Timed Course-Wise Coding & DSA Quizzes',
          'description': 'Interactive 30-second-per-question course quizzes covering HTML5, CSS3, JavaScript, Python, SQL, C, C++, Java, and DSA.',
        },
      };

    case 'ai-agent':
    case 'agent':
    case 'ai':
      return {
        title: 'AI Coding Agent – Generate & Run Code | Codevaible',
        description: 'Generate HTML/CSS/JS apps, Python, C/C++, and SQL code with the Codevaible AI Coding Agent, complete with live sandbox execution and auto-fix.',
        canonicalPath: '/ai-agent',
        keywords: 'ai code generator, ai coding agent, build html css js with ai, python ai generator, codevaible ai agent',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Codevaible AI Agent', path: '/ai-agent' },
        ],
        schema: {
          '@type': 'SoftwareApplication',
          'name': 'Codevaible AI Coding Agent',
          'applicationCategory': 'DeveloperApplication',
          'operatingSystem': 'Web Browser',
          'description': 'Autonomous AI coding agent that generates complete runnable multi-file applications and executes them live inside Codevaible.',
          'offers': {
            '@type': 'Offer',
            'price': '0',
            'priceCurrency': 'USD',
          },
        },
      };

    case 'game-zone':
    case 'games':
    case 'gamezone':
      return {
        title: 'Game Zone – Bug Hunter & 12 Coding Games | Codevaible',
        description: 'Play 12 interactive coding games up to Level 10 including Bug Hunter, SQL Query Quest, Regex Detective, Binary Blitz, HTML Balloon, and DSA Race.',
        canonicalPath: '/game-zone',
        keywords: 'bug hunter game, sql query game, regex game, binary bitwise game, coding games, html balloon challenge, css flexbox game, python puzzle, dsa race, codevaible game zone',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Game Zone', path: '/game-zone' },
        ],
        schema: {
          '@type': 'WebApplication',
          'name': 'Codevaible Game Zone — Bug Hunter & 12 Coding Games',
          'applicationCategory': 'EducationalApplication',
          'operatingSystem': 'Web Browser',
          'description': 'Interactive coding arcade featuring Bug Hunter, SQL Query Quest, Regex Detective, Binary & Bitwise Blitz, HTML Balloon Challenge, CSS Color Master, JavaScript Logic Battle, Python, C, C++, DSA Algorithm Race, and Code Maze.',
          'offers': {
            '@type': 'Offer',
            'price': '0',
            'priceCurrency': 'USD',
          },
        },
      };

    case 'resources':
      return {
        title: 'Developer Cheat Sheets & Roadmaps | Codevaible',
        description: 'Explore curated developer cheat sheets, programming roadmaps, HTML5 quick references, and practical coding resources on Codevaible.',
        canonicalPath: '/resources',
        keywords: 'developer cheat sheets, programming roadmaps, html cheatsheet, web dev resources, codevaible',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Resources', path: '/resources' },
        ],
        schema: {
          '@type': 'CollectionPage',
          'name': 'Codevaible Developer Cheat Sheets & Learning Roadmaps',
          'description': 'Quick-reference cheat sheets and structured learning roadmaps for web developers.',
        },
      };

    case 'about':
      return {
        title: 'About Codevaible – Coding Learning Lab',
        description: 'Discover Codevaible’s mission to make web development and computer science interactive, accessible, and hands-on with our browser Code Lab.',
        canonicalPath: '/about',
        keywords: 'about codevaible, coding education mission, interactive coding lab',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'About', path: '/about' },
        ],
        schema: {
          '@type': 'AboutPage',
          'name': 'About Codevaible Coding Learning Lab',
          'description': 'Learn about the Codevaible interactive coding education platform.',
        },
      };

    case 'contact':
      return {
        title: 'Contact Support & Community | Codevaible',
        description: 'Reach out to the Codevaible team for technical support, platform feedback, educational partnerships, and coding community inquiries.',
        canonicalPath: '/contact',
        keywords: 'contact codevaible, developer support, coding platform feedback',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Contact', path: '/contact' },
        ],
        schema: {
          '@type': 'ContactPage',
          'name': 'Contact Codevaible Support',
          'description': 'Support and community inquiries for Codevaible Coding Learning Lab.',
        },
      };

    case 'privacy-policy':
    case 'privacy':
      return {
        title: 'Privacy Policy & Ad Disclosures | Codevaible',
        description: 'Read the Codevaible Privacy Policy covering guest local storage, optional account data, Web3Forms contact inquiries, and Google AdSense advertising cookies.',
        canonicalPath: '/privacy-policy',
        keywords: 'codevaible privacy policy, google adsense privacy, cookies, data protection',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Privacy Policy', path: '/privacy-policy' },
        ],
        schema: {
          '@type': 'WebPage',
          'name': 'Privacy Policy — Codevaible Coding Learning Lab',
          'description': 'Privacy practices, advertising disclosures, and user rights on Codevaible.',
        },
      };

    case 'terms-and-conditions':
    case 'terms':
    case 'terms-of-service':
      return {
        title: 'Terms & Conditions | Codevaible',
        description: 'Review the Terms & Conditions governing educational use of Codevaible lessons, Code Lab compiler, quizzes, games, and advertisements.',
        canonicalPath: '/terms-and-conditions',
        keywords: 'codevaible terms and conditions, terms of service, acceptable use',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Terms & Conditions', path: '/terms-and-conditions' },
        ],
        schema: {
          '@type': 'WebPage',
          'name': 'Terms & Conditions — Codevaible Coding Learning Lab',
          'description': 'Terms of service and usage rights for Codevaible.',
        },
      };

    case 'cookie-policy':
    case 'cookies':
      return {
        title: 'Cookie & Storage Policy | Codevaible',
        description: 'Learn how Codevaible uses essential storage, analytics, and Google AdSense advertising cookies, plus how to manage or opt out of cookies.',
        canonicalPath: '/cookie-policy',
        keywords: 'codevaible cookie policy, advertising cookies, dart cookie opt out',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Cookie Policy', path: '/cookie-policy' },
        ],
        schema: {
          '@type': 'WebPage',
          'name': 'Cookie Policy — Codevaible Coding Learning Lab',
          'description': 'Cookie and local storage disclosures for Codevaible.',
        },
      };

    case 'disclaimer':
      return {
        title: 'Educational & Ad Disclaimer | Codevaible',
        description: 'Read educational content, Code Lab sandbox, AI output, and third-party advertising disclaimers for Codevaible Coding Learning Lab.',
        canonicalPath: '/disclaimer',
        keywords: 'codevaible disclaimer, educational disclaimer, advertising disclosure',
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Disclaimer', path: '/disclaimer' },
        ],
        schema: {
          '@type': 'WebPage',
          'name': 'Disclaimer — Codevaible Coding Learning Lab',
          'description': 'Educational, technical, and advertising disclaimers for Codevaible.',
        },
      };

    case 'login':
    case 'signup':
    case 'register':
    case 'forgot-password':
    case 'reset-password':
    case 'verify-email':
    case 'auth':
      return {
        title: 'Account Authentication | Codevaible',
        description: 'Sign in, register, verify your email, or recover your password for your Codevaible coding workspace.',
        canonicalPath: `/${primary}`,
        noindex: true,
      };

    case 'profile':
    case 'account':
    case 'progress':
    case 'certificates':
      return {
        title: 'Student Profile & Progress | Codevaible',
        description: 'Manage your Codevaible student profile, learning milestones, and cloud workspace settings.',
        canonicalPath: '/profile',
        noindex: true,
      };

    case 'dashboard':
      return {
        title: 'Student Learning Dashboard | Codevaible',
        description: 'Track your completed lessons, XP, daily learning streak, and saved projects in your Codevaible dashboard.',
        canonicalPath: '/dashboard',
        noindex: true,
      };

    case 'admin':
      return {
        title: 'Admin Console | Codevaible',
        description: 'Codevaible platform management and CMS dashboard.',
        canonicalPath: '/admin',
        noindex: true,
      };

    default:
      return {
        title: 'Codevaible – Interactive Coding Lab, HTML5 & DSA Platform',
        description: 'Learn HTML, CSS, JavaScript, Python, SQL, and DSA with interactive lessons, live Code Lab compiler, and real-world projects on Codevaible.',
        canonicalPath: '/',
        keywords: 'Codevaible, coding lab, learn code, coding tutorials, online compiler, html, dsa',
        breadcrumbs: [{ name: 'Home', path: '/' }],
      };
  }
}
