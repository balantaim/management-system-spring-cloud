package com.martinatanasov.management.system.image;

import com.martinatanasov.management.system.file.FileService;
import com.martinatanasov.management.system.limiter.UserLimitExceeded;
import com.martinatanasov.management.system.limiter.UserLimiterService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Path;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Unit tests for {@link ImageServiceImpl}. The rate limiter is mocked; the storage is
 * exercised against a temporary directory so that the real UUID naming, encoding and
 * lookup logic runs.
 * <p>
 * Note on token accounting: {@code canConvert} consumes a token as a side effect, so every
 * stubbed {@code true} answer spends one token. The tests assert on the number of interactions
 * rather than pretending the limiter is a passive query.
 */
@ExtendWith(MockitoExtension.class)
class ImageServiceImplTests {

    private static final String USER_ID = "user-1";
    @Mock
    private UserLimiterService userLimiterService;
    private FileService fileService;
    private ImageService imageService;

    @BeforeEach
    void createService(@TempDir Path storageDir) {
        fileService = spy(new FileService(storageDir.toString()));
        imageService = new ImageServiceImpl(userLimiterService, fileService);
    }

    @Nested
    @DisplayName("saveImage")
    class SaveImage {

        @Test
        @DisplayName("stores the image under a uuid based name and reports the remaining tokens")
        void storesValidImage() {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);
            when(userLimiterService.getRemainingTokens(USER_ID)).thenReturn(49L);

            ImageDto dto = success(imageService.saveImage(USER_ID, "photo.png", TestImages.png()));

            assertThat(dto.imageId()).endsWith(".png");
            assertThat(dto.remainingTokens()).isEqualTo("49");
            assertThat(uuidOf(dto.imageId())).isNotNull();
        }

        @Test
        @DisplayName("stores every supported format under its own extension")
        void storesSupportedFormats() {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);

            assertThat(success(imageService.saveImage(USER_ID, "photo.png", TestImages.png())).imageId()).endsWith(".png");
            assertThat(success(imageService.saveImage(USER_ID, "photo.jpg", TestImages.jpg())).imageId()).endsWith(".jpg");
            assertThat(success(imageService.saveImage(USER_ID, "photo.bmp", TestImages.bmp())).imageId()).endsWith(".bmp");
        }

        @Test
        @DisplayName("generates a new file name for every stored image")
        void generatesUniqueNames() {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);

            String first = success(imageService.saveImage(USER_ID, "photo.png", TestImages.png())).imageId();
            String second = success(imageService.saveImage(USER_ID, "photo.png", TestImages.png())).imageId();

            assertThat(imageService.listImages()).containsExactlyInAnyOrder(first, second);
        }

        @Test
        @DisplayName("stores bytes that can be decoded back into the original image")
        void storesDecodableBytes() throws IOException {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);

            String imageId = success(imageService.saveImage(USER_ID, "photo.png", TestImages.png())).imageId();

            BufferedImage stored = ImageIO.read(new ByteArrayInputStream(imageService.getImage(imageId)));
            assertThat(stored.getWidth()).isEqualTo(64);
            assertThat(stored.getHeight()).isEqualTo(64);
        }

        @Test
        @DisplayName("throws before consuming a token when the user limit is exhausted")
        void rejectsWhenLimitExceeded() {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(false);

            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo.png", TestImages.png()))
                    .isInstanceOf(UserLimitExceeded.class)
                    .hasMessageContaining(USER_ID);

            verify(fileService, never()).store(any(), any());
            verify(userLimiterService, never()).getRemainingTokens(any());
        }

        @ParameterizedTest
        @NullSource
        @ValueSource(strings = {"", "   "})
        @DisplayName("rejects a blank user id")
        void rejectsBlankUserId(String userId) {
            assertThatThrownBy(() -> imageService.saveImage(userId, "photo.png", TestImages.png()))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("User id must not be empty");

            verifyNoInteractions(userLimiterService);
            assertThat(imageService.listImages()).isEmpty();
        }

        @Test
        @DisplayName("rejects null image data")
        void rejectsNullData() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo.png", null))
                    .isInstanceOf(UnsupportedImageTypeException.class)
                    .hasMessageContaining("empty");

            verifyNoInteractions(userLimiterService);
        }

        @Test
        @DisplayName("rejects an empty payload")
        void rejectsZeroLengthData() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo.png", new byte[0]))
                    .isInstanceOf(UnsupportedImageTypeException.class)
                    .hasMessageContaining("empty");

            verifyNoInteractions(userLimiterService);
        }

        @Test
        @DisplayName("rejects content that no image reader supports")
        void rejectsGarbageData() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo.png", "not an image".getBytes()))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("Unsupported image format");

            assertThat(imageService.listImages()).isEmpty();
        }

        @Test
        @DisplayName("rejects a file name without an extension")
        void rejectsFilenameWithoutExtension() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo", TestImages.png()))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("Filename has no extension");
        }

        @Test
        @DisplayName("rejects a file name with a trailing dot")
        void rejectsFilenameEndingWithDot() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo.", TestImages.png()))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("Filename has no extension");
        }

        @Test
        @DisplayName("rejects an unsupported file type")
        void rejectsUnsupportedFileType() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo.tiff", TestImages.png()))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("Unsupported file type: tiff");
        }

        @Test
        @DisplayName("rejects a null file name")
        void rejectsNullFilename() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, null, TestImages.png()))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("Filename must not be null");
        }

        @ParameterizedTest
        @CsvSource({"photo.jpg", "photo.bmp"})
        @DisplayName("rejects an extension that does not match the image content")
        void rejectsMismatchedExtension(String filename) {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, filename, TestImages.png()))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("does not match the actual image content");

            assertThat(imageService.listImages()).isEmpty();
        }

        @Test
        @DisplayName("ignores the case of the file name extension")
        void ignoresFilenameCase() {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);

            assertThat(success(imageService.saveImage(USER_ID, "PHOTO.PNG", TestImages.png())).imageId())
                    .endsWith(".png");
        }

    }

    @Nested
    @DisplayName("convertImage")
    class ConvertImage {

        @Test
        @DisplayName("re-encodes a stored image into the target format")
        void convertsToTargetFormat() {
            String sourceId = store("photo.png", TestImages.png());
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);
            when(userLimiterService.getRemainingTokens(USER_ID)).thenReturn(48L);

            ImageDto dto = success(imageService.convertImage(USER_ID, sourceId, "bmp"));

            assertThat(dto.imageId()).endsWith(".bmp").isNotEqualTo(sourceId);
            assertThat(dto.remainingTokens()).isEqualTo("48");
            assertThat(imageService.getImage(dto.imageId())).startsWith(new byte[]{0x42, 0x4D});
        }

        @Test
        @DisplayName("does not remove the source image")
        void keepsSourceImage() {
            String sourceId = store("photo.png", TestImages.png());
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);

            String targetId = success(imageService.convertImage(USER_ID, sourceId, "bmp")).imageId();

            assertThat(imageService.listImages()).containsExactlyInAnyOrder(sourceId, targetId);
        }

        @ParameterizedTest
        @ValueSource(strings = {"  jpeg  ", "JPEG", "Jpg", "jpg"})
        @DisplayName("treats jpeg as an alias for jpg")
        void acceptsJpegAlias(String targetFormat) {
            String sourceId = store("photo.png", TestImages.png());
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);

            assertThat(success(imageService.convertImage(USER_ID, sourceId, targetFormat)).imageId())
                    .endsWith(".jpg");
        }

        @ParameterizedTest
        @ValueSource(strings = {"png", "bmp", "gif"})
        @DisplayName("ignores the case of the target format")
        void ignoresTargetFormatCase(String targetFormat) {
            String sourceId = store("photo.png", TestImages.png());
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);

            assertThat(success(imageService.convertImage(USER_ID, sourceId, targetFormat.toUpperCase())).imageId())
                    .endsWith("." + targetFormat);
        }

        @Test
        @DisplayName("throws before consuming a token when the user limit is exhausted")
        void rejectsWhenLimitExceeded() {
            String sourceId = store("photo.png", TestImages.png());
            when(userLimiterService.canConvert(USER_ID)).thenReturn(false);

            assertThatThrownBy(() -> imageService.convertImage(USER_ID, sourceId, "bmp"))
                    .isInstanceOf(UserLimitExceeded.class)
                    .hasMessageContaining(USER_ID);

            verify(userLimiterService, times(1)).getRemainingTokens(USER_ID);
            assertThat(imageService.listImages()).hasSize(1);
        }

        @Test
        @DisplayName("rejects an unsupported target format")
        void rejectsUnknownFormat() {
            String sourceId = store("photo.png", TestImages.png());

            assertThatThrownBy(() -> imageService.convertImage(USER_ID, sourceId, "tiff"))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("Unsupported target format: tiff");

            assertNoTokenSpentBeyondSetup();
        }

        @ParameterizedTest
        @NullSource
        @ValueSource(strings = {"", "   "})
        @DisplayName("rejects a blank target format")
        void rejectsBlankFormat(String targetFormat) {
            String sourceId = store("photo.png", TestImages.png());

            assertThatThrownBy(() -> imageService.convertImage(USER_ID, sourceId, targetFormat))
                    .isInstanceOf(UnsupportedImageFormatException.class)
                    .hasMessageContaining("Target format must not be empty");

            assertNoTokenSpentBeyondSetup();
        }

        @Test
        @DisplayName("rejects a blank user id before reading the storage")
        void rejectsBlankUserId() {
            String sourceId = store("photo.png", TestImages.png());

            assertThatThrownBy(() -> imageService.convertImage("  ", sourceId, "bmp"))
                    .isInstanceOf(IllegalArgumentException.class)
                    .hasMessageContaining("User id must not be empty");

            assertNoTokenSpentBeyondSetup();
        }

        @Test
        @DisplayName("propagates the lookup failure for an unknown image")
        void rejectsUnknownImage() {
            assertThatThrownBy(() -> imageService.convertImage(USER_ID, "missing.png", "bmp"))
                    .isInstanceOf(UnsupportedImageTypeException.class)
                    .hasMessageContaining("Image not found: missing.png");

            verifyNoInteractions(userLimiterService);
        }

    }

    @Nested
    @DisplayName("getImage")
    class GetImage {

        @Test
        @DisplayName("returns the stored bytes")
        void returnsStoredBytes() {
            String imageId = store("photo.png", TestImages.png());

            assertThat(imageService.getImage(imageId)).isEqualTo(fileService.read(imageId));
        }

        @Test
        @DisplayName("does not consume a rate limit token")
        void doesNotConsumeToken() {
            String imageId = store("photo.png", TestImages.png());

            imageService.getImage(imageId);

            verify(userLimiterService, times(1)).canConvert(USER_ID);
            verify(userLimiterService, times(1)).getRemainingTokens(USER_ID);
        }

        @Test
        @DisplayName("rejects an unknown image id")
        void rejectsUnknownImage() {
            assertThatThrownBy(() -> imageService.getImage("missing.png"))
                    .isInstanceOf(UnsupportedImageTypeException.class)
                    .hasMessageContaining("Image not found");

            verifyNoInteractions(userLimiterService);
        }


        @Test
        @DisplayName("rejects a blank image id")
        void rejectsBlankImageId() {
            assertThatThrownBy(() -> imageService.getImage("  "))
                    .isInstanceOf(UnsupportedImageTypeException.class)
                    .hasMessageContaining("Image id must not be empty");
        }

    }

    @Nested
    @DisplayName("deleteImage")
    class DeleteImage {

        @Test
        @DisplayName("removes the stored image")
        void removesImage() {
            String imageId = store("photo.png", TestImages.png());

            imageService.deleteImage(imageId);

            assertThat(imageService.listImages()).isEmpty();
            assertThat(fileService.resolve(imageId)).isNull();
        }

        @Test
        @DisplayName("rejects an unknown image id")
        void rejectsUnknownImage() {
            assertThatThrownBy(() -> imageService.deleteImage("missing.png"))
                    .isInstanceOf(UnsupportedImageTypeException.class)
                    .hasMessageContaining("Image not found: missing.png");
        }

        @Test
        @DisplayName("rejects a blank image id")
        void rejectsBlankImageId() {
            assertThatThrownBy(() -> imageService.deleteImage("  "))
                    .isInstanceOf(UnsupportedImageTypeException.class)
                    .hasMessageContaining("Image id must not be empty");
        }

        @Test
        @DisplayName("is idempotent only for images that still exist")
        void rejectsSecondDelete() {
            String imageId = store("photo.png", TestImages.png());

            imageService.deleteImage(imageId);

            assertThatThrownBy(() -> imageService.deleteImage(imageId))
                    .isInstanceOf(UnsupportedImageTypeException.class);
        }

    }

    @Nested
    @DisplayName("listImages")
    class ListImages {

        @Test
        @DisplayName("returns the stored file names in alphabetical order")
        void returnsStoredFileNames() {
            String first = store("a.png", TestImages.png());
            String second = store("b.png", TestImages.png());

            assertThat(imageService.listImages()).containsExactlyInAnyOrder(first, second).isSorted();
        }

        @Test
        @DisplayName("returns an empty list when nothing is stored")
        void returnsEmptyList() {
            assertThat(imageService.listImages()).isEmpty();
        }

        @Test
        @DisplayName("does not consume a rate limit token")
        void doesNotConsumeToken() {
            imageService.listImages();

            verifyNoInteractions(userLimiterService);
        }

    }

    @Nested
    @DisplayName("collaboration")
    class Collaboration {

        @Test
        @DisplayName("consumes exactly one rate limit token per stored image")
        void consumesSingleToken() {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);
            imageService.saveImage(USER_ID, "photo.png", TestImages.png());
            imageService.saveImage(USER_ID, "photo.png", TestImages.png());

            verify(userLimiterService, times(2)).canConvert(USER_ID);
            verify(userLimiterService, times(2)).getRemainingTokens(USER_ID);
        }

        @Test
        @DisplayName("passes the detected format to the storage")
        void passesDetectedFormatToStorage() {
            when(userLimiterService.canConvert(USER_ID)).thenReturn(true);
            ArgumentCaptor<byte[]> data = ArgumentCaptor.forClass(byte[].class);
            ArgumentCaptor<ImageFormat> format = ArgumentCaptor.forClass(ImageFormat.class);

            imageService.saveImage(USER_ID, "photo.png", TestImages.png());

            verify(fileService).store(data.capture(), format.capture());
            assertThat(format.getValue()).isEqualTo(ImageFormat.PNG);
            assertThat(data.getValue()).isNotEmpty();
        }

        @Test
        @DisplayName("never stores anything when the validation fails")
        void doesNotStoreOnValidationFailure() {
            assertThatThrownBy(() -> imageService.saveImage(USER_ID, "photo.png", new byte[0]))
                    .isInstanceOf(UnsupportedImageTypeException.class);

            verify(fileService, never()).store(any(), any());
        }

    }

    private String store(String filename, byte[] data) {
        when(userLimiterService.canConvert(USER_ID)).thenReturn(true);
        return success(imageService.saveImage(USER_ID, filename, data)).imageId();
    }

    /**
     * The rejected operation must not reach the limiter beyond the single successful
     * {@link #store} that seeds each test, so no extra token is accounted.
     */
    private void assertNoTokenSpentBeyondSetup() {
        verify(userLimiterService, times(1)).canConvert(USER_ID);
        verify(userLimiterService, times(1)).getRemainingTokens(USER_ID);
    }

    private static ImageDto success(ImageResult result) {
        assertThat(result).isInstanceOf(ImageResult.Success.class);
        return ((ImageResult.Success) result).imageDto();
    }

    private static UUID uuidOf(String filename) {
        return UUID.fromString(filename.substring(0, filename.lastIndexOf('.')));
    }

}