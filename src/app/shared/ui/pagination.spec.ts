import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Pagination } from './pagination';

@Component({
  imports: [Pagination],
  template: `<app-pagination [(page)]="page" [lastPage]="lastPage" [total]="total" [perPage]="10" />`,
})
class Host {
  page = signal(1);
  lastPage = 12;
  total = 115;
}

describe('Pagination', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };

  it('muestra el rango de resultados', async () => {
    const { el } = await setup();
    expect(el.textContent).toContain('Mostrando 1–10 de 115');
  });

  it('marca la página actual con aria-current y usa puntos suspensivos', async () => {
    const { el } = await setup();
    expect(el.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('1');
    expect(el.textContent).toContain('…');
  });

  it('avanza con el botón siguiente', async () => {
    const { fixture, el } = await setup();
    (el.querySelector('[aria-label="Página siguiente"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.page()).toBe(2);
    expect(el.textContent).toContain('Mostrando 11–20 de 115');
  });

  it('deshabilita "anterior" en la primera página', async () => {
    const { el } = await setup();
    expect((el.querySelector('[aria-label="Página anterior"]') as HTMLButtonElement).disabled).toBe(true);
  });
});
