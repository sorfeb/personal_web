import PageLayout from '@/components/PageLayout/PageLayout';
import { PageLayoutBody, PageLayoutHeader } from '@/components/PageLayout/PageLayout.parts';
import ImageGallery from '@/components/ImageGallery/ImageGallery';
import gallery from '@/data/photos.json';

export default function PhotosPage() {
  return (
    <PageLayout title="Photos">
      <PageLayoutHeader />
      <PageLayoutBody>
        <ImageGallery
          images={gallery.images}
          caption="Just several photos from my camera roll. Click on a thumbnail to view it in full size."
        />
      </PageLayoutBody>
    </PageLayout>
  );
}
