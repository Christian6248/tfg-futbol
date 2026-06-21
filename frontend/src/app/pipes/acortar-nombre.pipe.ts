import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'acortarNombre',
  standalone: true
})
export class AcortarNombrePipe implements PipeTransform {
  transform(nombre: string): string {
    if (!nombre) return '';
    
    const partes = nombre.trim().split(/\s+/);
    
    // Si es un nombre simple lo dejamos igual
    if (partes.length < 2) {
      return nombre;
    }
    
    // Si es compuesto, inicializamos el primer nombre y dejamos el apellido completo
    const primerNombreId = partes[0].charAt(0).toUpperCase();
    const apellido = partes[partes.length - 1];
    
    return `${primerNombreId}. ${apellido}`;
  }
}