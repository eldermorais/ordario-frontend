import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ReceptionReasonDrawerComponent } from './reception-reason-drawer.component';
import { ReceptionService } from '../services/reception.service';
import { ToastService } from '../../../core/services/toast.service';

describe('ReceptionReasonDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReceptionReasonDrawerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ReceptionService,
        ToastService
      ]
    }).compileComponents();
  });

  it('should create the component', () => {
    const fixture = TestBed.createComponent(ReceptionReasonDrawerComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });

  it('should emit closed when close is called', () => {
    const fixture = TestBed.createComponent(ReceptionReasonDrawerComponent);
    const component = fixture.componentInstance;
    let closed = false;
    component.closed.subscribe(() => (closed = true));
    component.close();
    expect(closed).toBe(true);
  });
});
