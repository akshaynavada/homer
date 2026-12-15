// Templates (BUILD_SPEC F18): starter projects loaded from templates/*.json.
// Each template defines a folder skeleton + a short onboarding blurb.

const BUILT_IN = [
  {
    id: 'blank',
    name: 'Blank Project',
    description: 'Empty Draft/Research/Trash roots.',
    build(project) {
      // roots already exist in a fresh project
    },
  },
  {
    id: 'novel',
    name: 'Novel (Chapters)',
    description: 'Draft root with chapter folders ready to fill.',
    build(project) {
      const roots = project.meta.get('roots');
      const draft = roots.get('Draft');
      for (let i = 1; i <= 3; i++) project.addFolder(`Chapter ${i}`, draft);
    },
  },
  {
    id: 'screenplay',
    name: 'Screenplay',
    description: 'Scene-oriented structure with a beat outline.',
    build(project) {
      const roots = project.meta.get('roots');
      const draft = roots.get('Draft');
      const act1 = project.addFolder('Act I', draft);
      project.addFolder('Act II', draft);
      project.addFolder('Act III', draft);
    },
  },
];

export function listTemplates() {
  return BUILT_IN.map(({ id, name, description }) => ({ id, name, description }));
}

export function loadTemplate(project, id) {
  const tpl = BUILT_IN.find((t) => t.id === id);
  if (!tpl) throw new Error(`Unknown template: ${id}`);
  tpl.build(project);
  return tpl;
}