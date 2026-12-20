// Start independent module downloads together on direct learning links.
if (['path','case','market','classrooms','join'].includes(new URLSearchParams(location.search).get('view'))) {
  for (const name of ['learning-bundle','curriculum','applied-cases','expanded-cases','beginner-cases','classrooms']) {
    const link=document.createElement('link');
    link.rel='modulepreload';
    link.href='/'+name+'.js';
    document.head.append(link);
  }
}
