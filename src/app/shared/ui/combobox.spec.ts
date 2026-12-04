import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Option } from '../../core/models';
import { Combobox } from './combobox';

const OPTIONS: Option[] = [
  { id: 1, label: 'Gabriel García Márquez' },
  { id: 2, label: 'Mario Vargas Llosa' },
];

@Component({
  imports: [Combobox],
  template: `<app-combobox inputId="who" [search]="search" [(value)]="selected" />`,
})
class Host {
  selected = signal<Option | null>(null);
  search = async (q: string): Promise<Option[]> => OPTIONS.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
}

describe('Combobox', () => {
  const setup = async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input') as HTMLInputElement;
    return { fixture, el, input };
  };

  it('expone el patrón ARIA de combobox', async () => {
    const { input } = await setup();
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('abre la lista al enfocar y permite elegir con el teclado', async () => {
    const { fixture, el, input } = await setup();
    input.dispatchEvent(new Event('focus'));
    await fixture.whenStable();
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelectorAll('[role="option"]').length).toBe(2);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();

    expect(fixture.componentInstance.selected()).toEqual(OPTIONS[1]);
    expect(input.value).toBe('Mario Vargas Llosa');
  });

  it('permite quitar la selección', async () => {
    const { fixture, el } = await setup();
    fixture.componentInstance.selected.set(OPTIONS[0]);
    await fixture.whenStable();
    (el.querySelector('[aria-label="Quitar selección"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(fixture.componentInstance.selected()).toBeNull();
  });
});
