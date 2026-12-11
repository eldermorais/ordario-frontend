import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';
import { SidebarComponent } from './sidebar.component';
import { AuthService } from '../../../core/auth/auth.service';
import { UserResponseDto } from '../../../models/auth.models';
import { InquirySite, SiteInboxService } from '../../../features/platform/services/site-inbox.service';

describe('SidebarComponent', () => {
  const currentUserSignal = signal<UserResponseDto | null>(null);

  beforeEach(async () => {
    currentUserSignal.set(null);
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        provideRouter([]),
        {
          provide: SiteInboxService,
          useValue: { unread: (site: InquirySite) => site === 'lestia' ? 2 : 3, unreadUpdates: () => EMPTY }
        },
        {
          provide: AuthService,
          useValue: {
            currentUser: currentUserSignal
          }
        }
      ]
    }).compileComponents();
  });

  it('should filter navigation links accurately by user role', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    const component = fixture.componentInstance;

    currentUserSignal.set({ role: 'ADMIN' } as UserResponseDto);
    expect(component.navItems().map(i => i.route)).toContain('/configuracoes');
    expect(component.navItems().map(i => i.route)).toContain('/dashboard');

    currentUserSignal.set({ role: 'DOCTOR' } as UserResponseDto);
    const docRoutes = component.navItems().map(i => i.route);
    expect(docRoutes).toContain('/atendimento');
    expect(docRoutes).toContain('/documentos');
    expect(docRoutes).not.toContain('/financeiro');
    expect(docRoutes).not.toContain('/configuracoes');

    currentUserSignal.set({ role: 'RECEPTIONIST' } as UserResponseDto);
    const recRoutes = component.navItems().map(i => i.route);
    expect(recRoutes).toContain('/recepcao');
    expect(recRoutes).not.toContain('/configuracoes');

    currentUserSignal.set({ role: 'SUPER_ADMIN' } as UserResponseDto);
    expect(component.navItems().map(i => i.route)).toEqual(['/plataforma', '/plataforma/contatos-lestia', '/plataforma/contatos-ordario']);
    expect(component.navItems()[1].count).toBe(2);
    expect(component.navItems()[2].count).toBe(3);
  });

  it('should toggle mobile menu open and close via Escape', () => {
    const fixture = TestBed.createComponent(SidebarComponent);
    const component = fixture.componentInstance;

    expect(component.mobileMenuOpen()).toBe(false);
    component.toggleMobileMenu();
    expect(component.mobileMenuOpen()).toBe(true);

    component.onEscape();
    expect(component.mobileMenuOpen()).toBe(false);
  });
});
