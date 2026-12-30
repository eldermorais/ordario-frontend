import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'ordario.sidebarCollapsed';

@Injectable({ providedIn: 'root' })
export class ShellLayoutService {
  readonly mobileMenuOpen = signal(false);
  readonly sidebarCollapsed = signal<boolean>(this.readInitialCollapsed());

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update(open => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  toggleSidebarCollapsed(): void {
    this.sidebarCollapsed.update(collapsed => {
      const next = !collapsed;
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignora ambientes sem localStorage
      }
      return next;
    });
  }

  private readInitialCollapsed(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
}
