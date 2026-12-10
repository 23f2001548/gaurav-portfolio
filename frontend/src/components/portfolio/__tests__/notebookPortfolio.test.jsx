import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

import { NotebookProvider } from '../NotebookContext';
import NotebookCell from '../NotebookCell';
import NotebookOutline from '../NotebookOutline';
import NavBar from '../NavBar';
import AboutSection from '../AboutSection';
import ProjectsSection from '../ProjectsSection';
import SkillsSection from '../SkillsSection';
import EducationSection from '../EducationSection';
import ContactSection from '../ContactSection';
import ChatWidget from '../ChatWidget';
import { splitFirstSentence } from '../notebookUtils';

const PROFILE = {
  name: 'Gaurav Jha',
  headline: 'Aspiring Data Analyst / Data Scientist',
  location: 'India',
  summary: 'Data Science student at IIT Madras. Builds ML and full-stack systems.',
  education: [
    {
      institution: 'Indian Institute of Technology Madras',
      degree: 'BS in Data Science and Applications',
      period: '2023 - Present',
      cgpa: 7.5,
      coursework: ['Machine Learning', 'Deep Learning', 'Databases and SQL'],
    },
  ],
  skills: {
    data_science_ml: ['PyTorch', 'TensorFlow', 'Scikit-learn'],
    languages: ['Python', 'SQL'],
    web_development: ['React', 'Flask'],
  },
  projects: [
    {
      name: 'Smart MCQ Solver',
      description: 'Deep learning and NLP project for a Kaggle competition',
      tech: ['Python', 'PyTorch', 'Hugging Face Transformers'],
      highlights: [
        'Compared TF-IDF + Logistic Regression, fine-tuned DeBERTa-v3-base and a from-scratch BiLSTM.',
        'Best Kaggle score of 0.75644 with DeBERTa; deployed on Streamlit and Hugging Face.',
      ],
      links: {
        github: 'https://github.com/23f2001548/DL-23f2001548-notebook-t22026',
        live: 'https://deberta-mcq-solver.streamlit.app/',
        model: 'https://huggingface.co/gauravjhaiitm/deberta-mcq-solver',
      },
    },
    {
      name: 'Quizmaster App',
      description: 'Multi-user exam preparation platform',
      tech: ['Flask', 'Redis', 'Celery'],
      highlights: ['Built role-based dashboards with Celery background jobs.'],
      links: { github: 'https://github.com/23f2001548/quizmaster-app' },
    },
  ],
  certifications: [
    {
      title: 'Business Analytics and Text Mining Modeling using Python',
      issuer: 'NPTEL Online Certification (IIT Roorkee)',
      grade: 'Elite + Silver',
      issued: 'Oct 2026',
    },
  ],
  links: {
    email: '23f2001548@ds.study.iitm.ac.in',
    linkedin: 'https://www.linkedin.com/in/gauravjhaiitm',
    github: 'https://github.com/23f2001548',
    kaggle: 'https://kaggle.com/gauravjhaiitm',
  },
};

describe('NotebookCell Kaggle run-to-open controls', () => {
  it('starts unexecuted cells hidden and opens output on Run', () => {
    vi.useFakeTimers();
    render(
      <NotebookProvider>
        <NotebookCell id="02-about" filename="02_test.md" rawData={{ ok: true }}>
          <p>About output</p>
        </NotebookCell>
      </NotebookProvider>
    );

    expect(screen.getByText('In [ ]:')).toBeTruthy();
    expect(screen.queryByText('About output')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /run cell$/i }));
    act(() => {
      vi.advanceTimersByTime(320);
    });

    expect(screen.getByText('In [2]:')).toBeTruthy();
    expect(screen.getByText('About output')).toBeTruthy();
  });

  it('increments execution counter on Re-run, toggles Raw JSON, and hides/shows output', () => {
    vi.useFakeTimers();
    render(
      <NotebookProvider>
        <NotebookCell
          id="01-hero"
          initialCount={1}
          filename="01_test.py"
          rawData={{ ok: true }}
        >
          <p>Rendered output</p>
        </NotebookCell>
      </NotebookProvider>
    );

    expect(screen.getByText('In [1]:')).toBeTruthy();
    expect(screen.getByText('Rendered output')).toBeTruthy();

    // Toggle Raw JSON
    fireEvent.click(screen.getByRole('button', { name: /raw json/i }));
    expect(screen.queryByText('Rendered output')).toBeNull();
    expect(screen.getByText(/"ok": true/)).toBeTruthy();

    // Toggle back and Re-run
    fireEvent.click(screen.getByRole('button', { name: /rendered/i }));
    fireEvent.click(screen.getByRole('button', { name: /run cell 01_test\.py/i }));
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(screen.getByText('In [2]:')).toBeTruthy();

    // Hide & show output
    fireEvent.click(screen.getByRole('button', { name: /hide output/i }));
    expect(screen.queryByText('Rendered output')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /show output/i }));
    expect(screen.getByText('Rendered output')).toBeTruthy();
  });
});

describe('Kaggle Outline & Portfolio notebook sections', () => {
  it('NavBar and NotebookOutline run all cells sequentially and support Reset', () => {
    vi.useFakeTimers();
    const onChat = vi.fn();
    render(
      <NotebookProvider>
        <NavBar onChat={onChat} />
        <NotebookOutline />
        <AboutSection profile={PROFILE} />
      </NotebookProvider>
    );

    expect(screen.getByText('1/6 run')).toBeTruthy();
    expect(screen.queryByText(/Data Science student at IIT Madras\./i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /ask ai/i }));
    expect(onChat).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /^Run All$/i }));
    act(() => {
      vi.advanceTimersByTime(1600);
    });

    expect(screen.getByText('6/6 open')).toBeTruthy();
    expect(screen.getByText('6/6 run')).toBeTruthy();
    expect(screen.getByText(/Data Science student at IIT Madras\./i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /reset/i }));
    expect(screen.getByText('1/6 run')).toBeTruthy();
    expect(screen.queryByText(/Data Science student at IIT Madras\./i)).toBeNull();
  });

  it('ProjectsSection shows visible highlights and DeBERTa model comparison strip once run', () => {
    vi.useFakeTimers();
    render(
      <NotebookProvider>
        <ProjectsSection projects={PROFILE.projects} />
      </NotebookProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /run cell$/i }));
    act(() => {
      vi.advanceTimersByTime(320);
    });

    expect(screen.getByText('Smart MCQ Solver')).toBeTruthy();
    expect(screen.getByText('DeBERTa-v3-base (0.75644)')).toBeTruthy();
    expect(screen.getByText('Kaggle 0.75644')).toBeTruthy();
    expect(screen.getByText(/Built role-based dashboards/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /model weights/i }).getAttribute('href')).toBe(
      'https://huggingface.co/gauravjhaiitm/deberta-mcq-solver'
    );
  });

  it('SkillsSection filters groups interactively', () => {
    render(<SkillsSection skills={PROFILE.skills} />);

    expect(screen.getAllByText('PyTorch').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Web Development' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /AI \/ ML & Data Science/i }));
    expect(screen.getByRole('heading', { name: 'AI / ML & Data Science' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Web Development' })).toBeNull();
  });

  it('EducationSection and ContactSection render credentials and recruiter actions', () => {
    const onChat = vi.fn();
    render(
      <>
        <EducationSection education={PROFILE.education} certifications={PROFILE.certifications} />
        <ContactSection links={PROFILE.links} onChat={onChat} />
      </>
    );

    expect(screen.getByText('BS in Data Science and Applications')).toBeTruthy();
    expect(screen.getByText('Elite + Silver')).toBeTruthy();
    expect(screen.queryByText(/7\.5/)).toBeNull();
    expect(screen.queryByText(/cgpa/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /ask gaurav's ai/i }));
    expect(onChat).toHaveBeenCalledTimes(1);
  });

  it('splitFirstSentence does not split inside Vue.js.', () => {
    const text = 'Builds apps with Flask and Vue.js. Seeking a data science role.';
    const [lead, rest] = splitFirstSentence(text);
    expect(lead).toBe('Builds apps with Flask and Vue.js.');
    expect(rest).toBe('Seeking a data science role.');
  });

  it('NavBar toggles mobile outline menu and ChatWidget closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <NotebookProvider>
        <NavBar onChat={() => {}} />
        <ChatWidget open={true} onClose={onClose} profile={PROFILE} />
      </NotebookProvider>
    );

    const toggle = screen.getByRole('button', { name: /toggle notebook outline/i });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('ChatWidget expands and compacts cleanly', () => {
    render(
      <NotebookProvider>
        <ChatWidget open={true} onClose={() => {}} profile={PROFILE} />
      </NotebookProvider>
    );

    const expandBtn = screen.getByRole('button', { name: /expand chat window/i });
    expect(expandBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(expandBtn);
    expect(screen.getByRole('button', { name: /compact chat window/i }).getAttribute('aria-pressed')).toBe('true');
  });
});
