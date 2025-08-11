
import React, { useEffect, useState, useMemo } from 'react'
import { load, save, uid } from './storage'

const DEFAULT = {
  sections: { characters: [], locations: [], events: [], items: [], notes: [] },
  tags: [], mapImage: null
}

function useAppState(){
  const [data, setData] = useState(()=> load('wb_min_data', DEFAULT))
  useEffect(()=> save('wb_min_data', data), [data])
  return [data, setData]
}

function now(){ return new Date().toISOString() }

export default function App(){
  const [data, setData] = useAppState()
  const [sel, setSel] = useState('characters')
  const [q, setQ] = useState('')
  const [filterTags, setFilterTags] = useState([])
  const sections = data.sections

  function addItem(title, content, tags){
    const item = { id: uid(), title, content, tags: tags||[], links: [], created: now(), updated: now() }
    setData(d=> ({...d, sections: {...d.sections, [sel]: [...d.sections[sel], item]}}))
  }
  function updateItem(id, patch){
    setData(d=> ({...d, sections: {...d.sections, [sel]: d.sections[sel].map(it=> it.id===id? {...it, ...patch, updated: now()}: it)}}))
  }
  function deleteItem(id){
    if(!confirm('Delete?')) return
    setData(d=> ({...d, sections: {...d.sections, [sel]: d.sections[sel].filter(it=> it.id!==id)}}))
  }
  function linkItems(fromId, toSection, toId){
    setData(d=> {
      const list = d.sections[sel].map(it=>{
        if(it.id===fromId){
          const exists = it.links.find(l=> l.toId===toId && l.toSection===toSection)
          if(!exists) it.links.push({toSection, toId})
        }
        return it
      })
      return {...d, sections: {...d.sections, [sel]: list}}
    })
  }
  function exportJSON(){ const blob=new Blob([JSON.stringify(data)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='wb_backup.json'; a.click(); URL.revokeObjectURL(url) }
  function importJSON(f){ const r=new FileReader(); r.onload=(e)=>{ try{ const j=JSON.parse(e.target.result); setData(j); alert('Imported') }catch{alert('Invalid')} }; r.readAsText(f) }

  const items = sections[sel] || []
  const results = useMemo(()=> items.filter(it=> (it.title+' '+it.content+' '+(it.tags||[]).join(' ')).toLowerCase().includes(q.toLowerCase()))
    .filter(it=> filterTags.length===0 || filterTags.every(t=> (it.tags||[]).includes(t)))
  , [items,q,filterTags,sections])

  return (
    <div className='app'>
      <header className='hdr'>
        <h1>Worldbuilding</h1>
        <div className='hdr-controls'>
          <input placeholder='Search...' value={q} onChange={e=>setQ(e.target.value)} />
          <button onClick={()=>exportJSON()}>Export</button>
          <label className='import'>Import<input type='file' accept='application/json' onChange={e=> importJSON(e.target.files[0])} hidden /></label>
        </div>
      </header>

      <div className='wrap'>
        <aside className='left'>
          <div className='tabs'>
            {Object.keys(sections).map(k=> <button key={k} className={k===sel?'active':''} onClick={()=>{ setSel(k); setQ('') }}>{k}</button>)}
          </div>
          <div className='tag-list'>
            <strong>Tags:</strong> {(data.tags||[]).map(t=> <button key={t} className={filterTags.includes(t)?'tactive':''} onClick={()=> setFilterTags(p=> p.includes(t)? p.filter(x=>x!==t): [...p,t])}>{t}</button>)}
          </div>
          <AddForm onAdd={addItem} tags={data.tags} onAddTag={(t)=> setData(d=> ({...d, tags: Array.from(new Set([...(d.tags||[]), t]))}))} />
        </aside>

        <main className='main'>
          <h2>{sel} <small>({results.length})</small></h2>
          <div className='list'>{results.map(it=> <Card key={it.id} item={it} onSave={(p)=> updateItem(it.id,p)} onDelete={()=> deleteItem(it.id)} onLink={(toS,toId)=> linkItems(it.id,toS,toId)} sections={sections} />)}</div>
        </main>

        <aside className='right'>
          <h3>Timeline</h3>
          <ol>{(sections.events||[]).slice().sort((a,b)=> (a.date||a.created) > (b.date||b.created)?1:-1).map(ev=> <li key={ev.id}>{ev.title} <small>{ev.date||ev.created}</small></li>)}</ol>
          <h3>Map</h3>
          <Map data={data} setData={setData} />
          <h3>Graph</h3>
          <Graph sections={sections} onSelect={(s,id)=>{ /* focus */ }} />
        </aside>
      </div>
      <footer className='ftr'>Minimal · Offline · Private</footer>
    </div>
  )
}

function AddForm({ onAdd, tags, onAddTag }){
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [tagsInput, setTagsInput] = useState('')
  function submit(e){ e.preventDefault(); if(!title.trim()) return alert('Title required'); onAdd(title.trim(), content.trim(), tagsInput.split(',').map(t=>t.trim()).filter(Boolean)); setTitle(''); setContent(''); setTagsInput('') }
  return (
    <form className='add' onSubmit={submit}>
      <input placeholder='Title' value={title} onChange={e=>setTitle(e.target.value)} />
      <textarea placeholder='Details' value={content} onChange={e=>setContent(e.target.value)} />
      <input placeholder='tags (comma)' value={tagsInput} onChange={e=>setTagsInput(e.target.value)} />
      <div className='row'><button type='submit'>Add</button></div>
    </form>
  )
}

function Card({ item, onSave, onDelete, onLink, sections }){
  const [edit, setEdit] = useState(false)
  const [t, setT] = useState(item.title)
  const [c, setC] = useState(item.content)
  const [tags, setTags] = useState((item.tags||[]).join(', '))
  const [linkTo, setLinkTo] = useState('')
  const [linkId, setLinkId] = useState('')
  useEffect(()=> { setT(item.title); setC(item.content); setTags((item.tags||[]).join(', ')) }, [item])
  return (
    <div className='card'>
      <div className='card-head'><strong>{item.title}</strong><div><button onClick={()=> setEdit(!edit)}>{edit? 'Cancel':'Edit'}</button><button onClick={onDelete}>Delete</button></div></div>
      {edit? <div className='edit'><input value={t} onChange={e=>setT(e.target.value)} /><textarea value={c} onChange={e=>setC(e.target.value)} /><input value={tags} onChange={e=>setTags(e.target.value)} /><div className='linkrow'><select value={linkTo} onChange={e=>{ setLinkTo(e.target.value); setLinkId('') }}><option value=''>Link to...</option>{Object.keys(sections).map(s=> <option key={s} value={s}>{s}</option>)}</select><select value={linkId} onChange={e=>setLinkId(e.target.value)}><option value=''>--</option>{(sections[linkTo]||[]).map(it=> <option key={it.id} value={it.id}>{it.title}</option>)}</select><button onClick={()=>{ if(!linkTo||!linkId) return; onLink(linkTo, Number(linkId)); setLinkTo(''); setLinkId('') }}>Link</button></div><button onClick={()=>{ onSave({title:t, content:c, tags: tags.split(',').map(x=>x.trim()).filter(Boolean)}); setEdit(false) }}>Save</button></div> : <div className='body'><p>{item.content}</p>{item.tags && item.tags.map(tag=> <span className='tag' key={tag}>{tag}</span>)}{item.links && item.links.map((l,i)=> <div className='link' key={i}>→ {l.toSection}: {(sections[l.toSection]||[]).find(x=> x.id==l.toId)?.title || '(missing)'}</div>)}</div>}
    </div>
  )
}

function Map({ data, setData }){
  const img = data.mapImage
  function pick(e){ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=(ev)=> setData({...data, mapImage: ev.target.result}); r.readAsDataURL(f) }
  return <div><input type='file' accept='image/*' onChange={pick} />{img && <img src={img} style={{maxWidth:'100%'}} alt='map' />}</div>
}

function Graph({ sections }){
  // build nodes and links from sections
  const nodes = []
  const links = []
  Object.keys(sections).forEach(sec => sections[sec].forEach(it => { nodes.push({id:it.id, label:it.title, section:sec}); (it.links||[]).forEach(l=> links.push({source:it.id, target:l.toId})) }))
  return <ForceGraph nodes={nodes} links={links} />
}

function ForceGraph({ nodes, links }){
  // simple static SVG layout: place nodes in circle and draw lines; works as minimal visualiser
  const N = nodes.length
  const w = 300, h = 300, cx = w/2, cy = h/2, r = Math.min(w,h)/2 - 30
  const positions = {}
  nodes.forEach((n,i)=>{ const a = (i/N) * Math.PI*2; positions[n.id] = {x: cx + Math.cos(a)*r, y: cy + Math.sin(a)*r} })
  return (
    <svg width={w} height={h} style={{border:'1px solid #ddd', borderRadius:6}}>
      {links.map((l,i)=>{ const s = positions[l.source], t = positions[l.target]; if(!s||!t) return null; return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="#888" /> })}
      {nodes.map(n=>{ const p=positions[n.id]; return <g key={n.id}><circle cx={p.x} cy={p.y} r={14} fill="#60a5fa" /><text x={p.x} y={p.y+4} fontSize="9" textAnchor="middle" fill="#fff">{n.label.slice(0,8)}</text></g> })}
    </svg>
  )
}
