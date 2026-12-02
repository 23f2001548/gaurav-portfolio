import { render, screen, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';

afterEach(cleanup);

// Mock HeroScene — WebGL cannot run in jsdom
vi.mock('../HeroScene', () => ({ default: () => <canvas data-testid="hero-canvas" /> }));

import HeroSection from '../HeroSection';

const mockProfile = {
  name: 'Gaurav K',
  headline: 'Full-stack developer & ML engineer',
  bio: 'I build things that matter.',
  skills: ['React', 'Python', 'Three.js', 'Node.js', 'TypeScript', 'FastAPI'],
  projects: [
    { name: 'Chat Portfolio', tech_stack: ['React', 'FastAPI'], description: 'AI portfolio chat' },
    { name: 'Nebula Sim',     tech_stack: ['WebGL', 'GLSL'],    description: 'GPU particle sim' },
    { name: 'DataFlow',       tech_stack: ['Python', 'Pandas'], description: 'ETL pipeline' },
    { name: 'QuantBot',       tech_stack: ['Python', 'RL'],     description: 'Algo trading' },
  ],
  links: {
    github: 'https://github.com/gaurav',
    linkedin: 'https://linkedin.com/in/gaurav',
    email: 'gaurav@example.com',
  },
  location: 'Chennai, India',
};

const mouse = { current: { x: 0, y: 0 } };

describe('HeroSection', () => {
  it('renders the GK brand initials', () => {
    render(<HeroSection profile={mockProfile} onChat={() => {}} mouse={mouse} />);
    expect(screen.getByText('GK')).toBeTruthy();
  });

  it('renders project count in counter element', () => {
    render(<HeroSection profile={mockProfile} onChat={() => {}} mouse={mouse} />);
    const counter = document.querySelector('.axon-counter');
    expect(counter).not.toBeNull();
    expect(counter.textContent.trim()).toBe('04');
  });

  it('renders first four project card names', () => {
    render(<HeroSection profile={mockProfile} onChat={() => {}} mouse={mouse} />);
    expect(screen.getAllByText('Chat Portfolio').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Nebula Sim').length).toBeGreaterThan(0);
  });

  it('renders [info] heading and bio text', () => {
    render(<HeroSection profile={mockProfile} onChat={() => {}} mouse={mouse} />);
    expect(screen.getByText('[info]')).toBeTruthy();
    expect(screen.getByText('I build things that matter.')).toBeTruthy();
  });

  it('renders [connect] with github link', () => {
    render(<HeroSection profile={mockProfile} onChat={() => {}} mouse={mouse} />);
    expect(screen.getByText('[connect]')).toBeTruthy();
    const ghLink = screen.getByRole('link', { name: /github/i });
    expect(ghLink.getAttribute('href')).toBe('https://github.com/gaurav');
  });

  it('renders "Chat with AI" button in connect section', () => {
    render(<HeroSection profile={mockProfile} onChat={() => {}} mouse={mouse} />);
    const btns = screen.getAllByRole('button');
    const chatBtn = btns.find(b => /chat with ai/i.test(b.textContent));
    expect(chatBtn).toBeTruthy();
  });
});
