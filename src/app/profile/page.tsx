'use client';

import React from 'react';
import Image from 'next/image';
import PageLayout from '../../components/PageLayout/PageLayout';
import Icon from '@/components/ui/Icon';
import styles from './Profile.module.css';
import { useAudioManager } from '../../hooks/useAudioManager';

const ProfilePage: React.FC = () => {
  const { playSound } = useAudioManager();

  return (
    <PageLayout title="Profile" variant="open" size="wide">
      <PageLayout.Header />
      <PageLayout.Body>
        <div className={styles.profile}>
          <Image
            src="/assets/images/myBody.webp"
            alt="Soros as an avatar"
            className={styles.avatar}
            width={669}
            height={1615}
            sizes="(width <= 768px) 25vw, 300px"
          />
          <div className={styles.text}>
            <p>
              A Computer Science student at Universitas Indonesia, captivated by the vibrant fusion
              of technology and art that defines our era. In a world where artificial intelligence,
              cloud computing, and immersive technologies continually reshape our future, I find
              beauty in weaving lines of code with creative expression.
            </p>
            <p>
              My ambition is to build purposeful, meticulously engineered software that resonates
              with people on a profound level—software that isn’t just functional, but inspires a
              sense of wonder. I believe that integrating design, artistry, and technical prowess
              can spark new forms of connection and empathy, transforming routine digital tools into
              experiences that enrich our global community, further accelerating humanity’s progress
              to be all connected in The Wired.
            </p>
            <p>
              Drawn to art and innovation from every corner of the world, I strive to craft
              solutions that reflect diverse perspectives, uplifting individuals and bridging
              cultures. Each endeavor is an opportunity to push the boundaries between logic and
              creativity, as I work to leave a positive mark on the ever-evolving tapestry of modern
              technology.
            </p>
            <a
              href="https://www.linkedin.com/in/soros-febriano/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.contact}
              onMouseEnter={() => playSound('divine')}
              onClick={() => playSound('click')}
            >
              <Icon name="linkedin" tone="dark" />
              Contact me on LinkedIn
            </a>
          </div>
        </div>
      </PageLayout.Body>
      <PageLayout.Prompts />
    </PageLayout>
  );
};

export default ProfilePage;
