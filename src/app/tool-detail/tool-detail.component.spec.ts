import { TestBed } from '@angular/core/testing';
import { InspectorService } from '../inspector.service';
import { ToolDetailComponent } from './tool-detail.component';

describe('ToolDetailComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ToolDetailComponent] }).compileComponents();
  });

  it('keeps arguments when switching between form and JSON', () => {
    const inspector = TestBed.inject(InspectorService);
    inspector.connectDemo();
    inspector.selectTool(inspector.tools().find((tool) => tool.name === 'echo')!);
    const fixture = TestBed.createComponent(ToolDetailComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.formRef!.set('message', 'hello');
    fixture.detectChanges();
    component.switchToJson();
    fixture.detectChanges();
    expect(JSON.parse(component.editorRef!.value())['message']).toBe('hello');
    component.editorRef!.setValue('{"message":"updated","extra":null}');
    component.switchToForm();
    expect(component.formArgs()['message']).toBe('updated');
    component.switchToJson();
    expect(JSON.parse(component.editorRef!.value())['extra']).toBeNull();
    component.editorRef!.setValue('{"message":""}');
    component.switchToForm();
    component.switchToJson();
    expect(JSON.parse(component.editorRef!.value())['message']).toBe('');
  });

  it('restores the arguments from a saved call', () => {
    const inspector = TestBed.inject(InspectorService);
    inspector.connectDemo();
    const fixture = TestBed.createComponent(ToolDetailComponent);
    fixture.detectChanges();
    const error = inspector.loadCollection({
      id: '1', name: 'saved', toolName: 'echo', args: { message: 'saved value' },
      serverUrl: 'demo://localhost', savedAt: '2026-01-01',
    });
    fixture.detectChanges();
    expect(error).toBeNull();
    expect(fixture.componentInstance.formArgs()['message']).toBe('saved value');
    expect(JSON.parse(fixture.componentInstance.editorRef!.value())['message']).toBe('saved value');
  });
});
