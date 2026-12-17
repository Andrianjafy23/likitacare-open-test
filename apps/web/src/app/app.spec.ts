import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { RealtimeService } from './core/realtime.service';
import { SoundService } from './core/sound.service';

@Component({ standalone: true, template: '<h1>Surveillance des patients</h1>' })
class TestPage {}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([{ path: '', component: TestPage }]),
        { provide: RealtimeService, useValue: { connected: signal(true), alarms: signal([]), connect: vi.fn() } },
        { provide: SoundService, useValue: { enabled: signal(true), mutedUntil: signal(null), remainingSeconds: signal(0) } },
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand strong')?.textContent).toContain('Plateforme de surveillance');
  });
});
