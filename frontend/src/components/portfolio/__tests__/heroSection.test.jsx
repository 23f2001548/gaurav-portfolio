import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';

afterEach(cleanup);

import HeroSection from '../HeroSection';
import { NotebookProvider } from '../NotebookContext';

const mockProfile = {
  name: 'Gaurav Jha',
  headline: 'Aspiring Data Analyst / Data Scientist',
  summary: 'Data Science student at IIT Madras building ML and web apps. Seeking a data science role.',
  education: [
    {
      institution: 'Indian Institute of Technology Madras',
      degree: 'BS in Data Science and Applications',
      period: '2023 - Present',
      cgpa: 7.5,
    },
  ],
  skills: {
    data_science_ml: ['PyTorch', 'TensorFlow', 'Scikit-learn'],
    languages: ['Python', 'SQL'],
  },
  projects: [
    { name: 'Quizmaster App', tech: ['Flask', 'Redis'], description: 'Exam prep platform' },
    { name: 'IITM BS Hub', tech: ['React 19', 'Vite'], description: 'Resource hub' },
    { name: 'Smart MCQ Solver', tech: ['Python', 'PyTorch', 'Transformers'], description: 'Kaggle NLP project' },
  ],
  certifications: [
    { title: 'Cloud Computing', issuer: 'NPTEL', grade: 'Elite + Silver', issued: '2026' },
  ],
  links: {
    github: 'https://github.com/23f2001548',
    kaggle: 'https://kaggle.com/gauravjhaiitm',
    linkedin: 'https://linkedin.com/in/gauravjhaiitm',
    email: '23f2001548@ds.study.iitm.ac.in',
  },
  location: 'India',
};

describe('HeroSection (ML Notebook)', () => {
  it('renders candidate name and notebook cell header', () => {
    render(
      <NotebookProvider>
        <HeroSection profile={mockProfile} onChat={() => {}} />
      </NotebookProvider>
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Gaurav Jha' })).toBeTruthy();
    expect(screen.getByText('01_candidate_profile.py')).toBeTruthy();
  });

  it('renders real metrics derived from profile', () => {
    render(
      <NotebookProvider>
        <HeroSection profile={mockProfile} onChat={() => {}} />
      </NotebookProvider>
    );
    expect(screen.getByText('7.5')).toBeTruthy();
    expect(screen.getByText('0.75644')).toBeTruthy();
    expect(screen.getByText('03')).toBeTruthy();
  });

  it('renders GitHub and Kaggle links from profile', () => {
    render(
      <NotebookProvider>
        <HeroSection profile={mockProfile} onChat={() => {}} />
      </NotebookProvider>
    );
    const ghLink = screen.getByRole('link', { name: /github/i });
    expect(ghLink.getAttribute('href')).toBe('https://github.com/23f2001548');
    const kgLink = screen.getByRole('link', { name: /kaggle/i });
    expect(kgLink.getAttribute('href')).toBe('https://kaggle.com/gauravjhaiitm');
  });

  it('invokes onChat when "Ask Gaurav\'s AI" is clicked', () => {
    const onChat = vi.fn();
    render(
      <NotebookProvider>
        <HeroSection profile={mockProfile} onChat={onChat} />
      </NotebookProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: /ask gaurav's ai/i }));
    expect(onChat).toHaveBeenCalledTimes(1);
  });

  it('allows inspecting neural pipeline layers interactively', () => {
    render(
      <NotebookProvider>
        <HeroSection profile={mockProfile} onChat={() => {}} />
      </NotebookProvider>
    );
    expect(screen.getByText('[B, 512, 768]')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Classifier' }));
    expect(screen.getByText('[B, 4]')).toBeTruthy();
  });
});
