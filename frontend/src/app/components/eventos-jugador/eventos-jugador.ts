import { Component, Input, ChangeDetectionStrategy } from '@angular/core';


@Component({
  selector: 'app-eventos-jugador',
  standalone: true,
  imports: [],
  host: { '[class.inline]': 'enLinea' },
  template: `
    @if (goles || asistencias || amarillas || rojas) {
      <span class="events">
        @if (goles) {
          <span class="event goal" [title]="goles + ' goles'" [attr.aria-label]="goles + ' goles'"><i class="fa-solid fa-futbol" aria-hidden="true"></i>@if (goles > 1) {
          <b>{{ goles }}</b>
        }</span>
      }
      @if (asistencias) {
        <span class="event assist" [title]="asistencias + ' asistencias'" [attr.aria-label]="asistencias + ' asistencias'"><i class="fa-solid fa-shoe-prints" aria-hidden="true"></i>@if (asistencias > 1) {
        <b>{{ asistencias }}</b>
      }</span>
    }
    @if (amarillas) {
      <span class="event yellow" [title]="amarillas + ' tarjetas amarillas'" [attr.aria-label]="amarillas + ' tarjetas amarillas'"><i class="fa-solid fa-square" aria-hidden="true"></i>@if (amarillas > 1) {
      <b>{{ amarillas }}</b>
    }</span>
    }
    @if (rojas) {
      <span class="event red" [title]="rojas + ' tarjetas rojas'" [attr.aria-label]="rojas + ' tarjetas rojas'"><i class="fa-solid fa-square" aria-hidden="true"></i>@if (rojas > 1) {
      <b>{{ rojas }}</b>
    }</span>
    }
    </span>
    }
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    :host { position: absolute; inset: 0; pointer-events: none; }
    .events { display: contents; }
    .event { position: absolute; display: inline-flex; align-items: center; justify-content: center; gap: 2px; min-width: 15px; height: 15px; box-sizing: border-box; border-radius: 5px; padding: 1px 2px; border: 1px solid #fff; background: white; font-size: 10px; line-height: 1; box-shadow: 0 1px 3px #0006; }
    .goal { top: -5px; left: -9px; }
    .assist { bottom: 0; left: -10px; }
    .yellow { bottom: 0; right: -10px; }
    .red { top: -5px; right: -9px; }
    .goal { color: #172e47; } .assist { background: #195994; color: white; }
    .yellow { color: #ad7100; background: #fff3a8; } .red { color: #b91c1c; background: #ffe1e1; }
    :host(.inline) { position: static; pointer-events: auto; }
    :host(.inline) .events { display: inline-flex; gap: 3px; }
    :host(.inline) .event { position: static; }
  `]
})
export class EventosJugador {
  @Input() enLinea = false;
  @Input() goles = 0;
  @Input() asistencias = 0;
  @Input() amarillas = 0;
  @Input() rojas = 0;
}
