'use client';

import React, { useRef, useState } from 'react';
import { CldImage } from 'next-cloudinary';
import { useAudioManager } from '@/hooks/useAudioManager';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import styles from './ImageGallery.module.css';

interface ImageGalleryProps {
  /** Cloudinary public ids. Each doubles as the picture's caption. */
  images: string[];
  caption: string;
}

/** Thumbnail grid with a lightbox. Shared by /photos and /media. */
const ImageGallery: React.FC<ImageGalleryProps> = ({ images, caption }) => {
  const { playSound } = useAudioManager();
  const lightboxRef = useRef<HTMLDialogElement>(null);
  // Outlives closing, so the picture is still there while it spins away.
  const [selected, setSelected] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const open = (image: string) => {
    playSound('navigation');
    setSelected(image);
    setIsOpen(true);
    lightboxRef.current?.showModal();
  };

  const close = () => lightboxRef.current?.close();

  useGamepadScope({
    id: 'image-lightbox',
    enabled: isOpen,
    handlers: { back: close, confirm: close },
  });

  return (
    <>
      <p className={styles.caption}>{caption}</p>

      <div className={styles.grid}>
        {images.map((image) => (
          <button
            key={image}
            type="button"
            className={styles.item}
            onClick={() => open(image)}
            onMouseEnter={() => playSound('divine')}
          >
            <span className={styles.thumbnail}>
              <CldImage src={image} alt="" fill sizes="(width <= 768px) 30vw, 150px" />
            </span>
            <span className={styles.title}>{image}</span>
          </button>
        ))}
      </div>

      {/* A native dialog: focus trap, Escape and the top layer come with it. */}
      <dialog
        ref={lightboxRef}
        className={styles.lightbox}
        aria-label={selected ?? undefined}
        onClose={() => setIsOpen(false)}
      >
        <button type="button" className={styles.closeArea} onClick={close} aria-label="Close image">
          {selected && (
            <CldImage
              src={selected}
              alt={selected}
              width={800}
              height={600}
              sizes="min(92vw, 800px)"
              className={styles.picture}
            />
          )}
        </button>
      </dialog>
    </>
  );
};

export default ImageGallery;
