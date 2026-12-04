import { HttpErrorResponse } from '@angular/common/http';
import { dateInDays, emptyToNull, endOfDay, errorMessage, toId } from './utils';

describe('errorMessage', () => {
  it('usa el campo "error" que devuelve la API', () => {
    const err = new HttpErrorResponse({ status: 409, error: { error: 'El ejemplar no está disponible para préstamo' } });
    expect(errorMessage(err)).toBe('El ejemplar no está disponible para préstamo');
  });

  it('une los mensajes de validación por campo', () => {
    const err = new HttpErrorResponse({ status: 400, error: { title: 'El título es obligatorio', isbn: 'ISBN no válido' } });
    expect(errorMessage(err)).toBe('El título es obligatorio · ISBN no válido');
  });

  it('informa cuando no hay conexión', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 0 }))).toContain('No se pudo conectar');
  });

  it('traduce el estado 423 (cuenta bloqueada)', () => {
    expect(errorMessage(new HttpErrorResponse({ status: 423 }))).toContain('bloqueada');
  });

  it('tiene un mensaje genérico para errores desconocidos', () => {
    expect(errorMessage(new Error('x'))).toBe('Ocurrió un error inesperado.');
  });
});

describe('helpers de formato', () => {
  it('toId convierte texto en número y vacío en null', () => {
    expect(toId('12')).toBe(12);
    expect(toId('')).toBeNull();
    expect(toId(null)).toBeNull();
  });

  it('emptyToNull recorta y descarta cadenas vacías', () => {
    expect(emptyToNull('  hola ')).toBe('hola');
    expect(emptyToNull('   ')).toBeNull();
  });

  it('endOfDay agrega la hora final del día', () => {
    expect(endOfDay('2027-03-05')).toBe('2027-03-05T23:59:59');
  });

  it('dateInDays devuelve una fecha ISO sin hora', () => {
    expect(dateInDays(0)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dateInDays(1) > dateInDays(0)).toBe(true);
  });
});
