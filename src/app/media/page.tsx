import PageLayout from '@/components/PageLayout/PageLayout';
import { PageLayoutBody, PageLayoutHeader } from '@/components/PageLayout/PageLayout.parts';
import ImageGallery from '@/components/ImageGallery/ImageGallery';
import gallery from '@/data/medias.json';

export default function MediaPage() {
  return (
    <PageLayout title="Media">
      <PageLayoutHeader />
      <PageLayoutBody>
        <ImageGallery images={gallery.images} caption="Intriguing medias I found or made" />
      </PageLayoutBody>
    </PageLayout>
  );
}
