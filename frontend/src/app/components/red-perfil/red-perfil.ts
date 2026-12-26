import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { SocialService } from '../../services/social';

@Component({
  selector: 'app-red-perfil', standalone: true, imports: [RouterLink],
  templateUrl: './red-perfil.html', styleUrl: './red-perfil.css', changeDetection: ChangeDetectionStrategy.Eager
})
export class RedPerfil implements OnInit {
  private readonly social = inject(SocialService);
  private readonly destroyRef = inject(DestroyRef);
  resumen: { seguidores: number; siguiendo: number } | null = null;
  error = false;
  ngOnInit(): void { this.cargar(); }
  cargar(): void {
    this.error = false;
    this.social.resumenRed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => this.resumen = res.datos,
      error: () => this.error = true
    });
  }
}
