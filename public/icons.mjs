const paths={
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 orders:'m3 7 9-5 9 5-9 5z M3 7v10l9 5 9-5V7 M12 12v10 M7.5 4.5l9 5',
 log:'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 5 2.3q-2 1-2 2.7m0 3h.1',
 person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2',
 down:'m6 9 6 6 6-6',arrow:'M4 12h16m-6-6 6 6-6 6',up:'M5 19 19 5M5 5h14v14',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'m6 6 12 12M18 6 6 18',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 anchor:'M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M12 8v14m-4-11h8M2 15q1 6 10 7 9-1 10-7m-20 3v-3l3 1m14 0 3-1v3',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
 ship:'m2 14 10-4 10 4-3 6M2 14l3 6m0-7V6h14v7M9 6V3h6v3M2 21q3 2 5 0 3-2 5 0 3 2 5 0 2-2 5 0M12 10v6',
 play:'m6 4 14 8-14 8z',pause:'M5 4h4v16H5z M15 4h4v16h-4z',
 replay:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
 check:'m4 12 5 5L20 6', more:'M4 12h.5m7.5 0h.5m7.5 0h.5',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 temp:'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 9v9m6-12h2m-2 4h2',
 edit:'m14 5 4 4M3 21l5-1L21 7l-4-4L4 16z',
 file:'M5 2h9l5 5v15H5z M14 2v6h5M9 12h6m-6 4h6',
 print:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6z',
 save:'M12 3v12l5-5m-5 5-5-5M4 16v5h16v-5',
 scale:'M12 3v18M7 21h10M3 6h18M5 6l-4 9h8zM19 6l-4 9h8z'
}
export const icon=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="${k==='more'?4:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
