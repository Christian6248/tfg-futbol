import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth';

@Component({ selector: 'app-demo-entry', standalone: true, template: '<p>Abriendo perfil de prueba…</p>' })
export class DemoEntry implements OnInit {
  constructor(private auth: AuthService, private router: Router) {}
  ngOnInit(): void {
    this.auth.entrarEnDemo();
    void this.router.navigateByUrl('/app', { replaceUrl: true });
  }
}
