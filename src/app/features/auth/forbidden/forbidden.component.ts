import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/auth/auth.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-forbidden',
  standalone: true,
  imports: [CommonModule, IconComponent],
  template: `
    <div class="forbidden-page">
      <div class="patient-state" role="alert">
        <app-icon name="lock" [size]="48" customClass="forbidden-icon" />
        <h2>{{ title }}</h2>
        <p>{{ detail }}</p>

        <div class="forbidden-info">
          <span>Perfil logado atualmente: <strong>{{ roleLabel() }}</strong></span>
          <p>Caso precise de acesso a este módulo ou ação, solicite a alteração de permissão ao Administrador da Clínica.</p>
        </div>

        <div class="forbidden-actions">
          <button type="button" class="button primary" (click)="goHome()">
            Voltar para a página inicial
          </button>
          <button type="button" class="button" (click)="logout()">
            Trocar de usuário
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .forbidden-page {
      padding: 40px 20px;
      max-width: 600px;
      margin: 40px auto;
      background: white;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      box-shadow: 0 2px 4px #123c1e05;
    }
    .forbidden-icon {
      color: #ad3d3d;
      margin-bottom: 12px;
    }
    .forbidden-actions {
      margin-top: 24px;
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .forbidden-info {
      margin-top: 20px;
      padding: 16px;
      background: #fdf7f7;
      border: 1px solid #f2dcdc;
      border-radius: 8px;
      font-size: 13px;
      color: #723434;
      line-height: 1.6;
    }
  `]
})
export class ForbiddenComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  title = 'Acesso Negado';
  detail = 'Seu perfil de usuário não possui permissão para acessar esta área ou executar esta operação.';
  code = 'FORBIDDEN_ACCESS';

  constructor() {
    const nav = this.router.getCurrentNavigation();
    const state = nav?.extras?.state;
    if (state) {
      if (state['title']) this.title = state['title'];
      if (state['detail']) this.detail = state['detail'];
      if (state['code']) this.code = state['code'];
    }
  }

  roleLabel(): string {
    const role = this.auth.currentUser()?.role;
    if (role === 'ADMIN') return 'Administrador';
    if (role === 'RECEPTIONIST') return 'Recepção';
    if (role === 'DOCTOR') return 'Médico';
    return 'Não identificado';
  }

  goHome(): void {
    const role = this.auth.currentUser()?.role;
    if (role === 'DOCTOR') {
      this.router.navigate(['/atendimento']);
    } else {
      this.router.navigate(['/agenda']);
    }
  }

  logout(): void {
    this.auth.logout();
  }
}
