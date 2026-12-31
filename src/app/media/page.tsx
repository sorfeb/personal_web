import PageLayout from '@/components/PageLayout/PageLayout';
import {
  PageLayoutBody,
  PageLayoutHeader,
  PageLayoutPrompts,
} from '@/components/PageLayout/PageLayout.parts';
import ImageGallery from '@/components/ImageGallery/ImageGallery';
import gallery from '@/data/medias.json';

export default function MediaPage() {
  return (
    <PageLayout title="Media" size="wide" variant="open">
      <PageLayoutHeader />
      <PageLayoutBody>
        <ImageGallery images={gallery.images} caption="Intriguing media I found or made" />
      </PageLayoutBody>
      <PageLayoutPrompts />
    </PageLayout>
  );
}
