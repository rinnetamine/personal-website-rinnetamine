import { useEffect, useRef, useState } from 'react';

const file = 'Artjoms_Dvils_CV.pdf';

/** The real CV file as pictures, because phones show an embedded PDF badly or not at all. Screen readers get the plain CV instead. */
export default function CvFile() {
  const second = useRef<HTMLImageElement>(null);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const read = () => setPage(second.current!.getBoundingClientRect().top < innerHeight / 2 ? 2 : 1);
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, []);
  return (
    <div className="file">
      <h2 className="hidden">CV file</h2>
      <div className="bar">
        <p><span>{file}</span><span>Page {page} of 2</span></p>
        <p><a id="download" href={`/terminal/${file}`} download>D=Download</a><a id="open-pdf" href={`/terminal/${file}`} target="_blank" rel="noreferrer">O=Open PDF</a></p>
      </div>
      <img src="/terminal/cv-1.webp" width={1653} height={2339} alt="" />
      <img ref={second} src="/terminal/cv-2.webp" width={1653} height={2339} alt="" />
    </div>
  );
}
