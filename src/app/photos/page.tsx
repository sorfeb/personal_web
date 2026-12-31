import PageLayout from '@/components/PageLayout/PageLayout';
import {
  PageLayoutBody,
  PageLayoutHeader,
  PageLayoutPrompts,
} from '@/components/PageLayout/PageLayout.parts';
import ImageGallery from '@/components/ImageGallery/ImageGallery';
import gallery from '@/data/photos.json';

export default function PhotosPage() {
  return (
    <PageLayout title="Photos" size="wide" variant="open">
      <PageLayoutHeader />
      <PageLayoutBody>
        <ImageGallery
          images={gallery.images}
          caption="A few photos from my camera roll. Open one to see it in full size."
        />
      </PageLayoutBody>
      <PageLayoutPrompts />
    </PageLayout>
  );
}
