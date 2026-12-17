package com.martinatanasov.management.system.image;

import com.martinatanasov.management.system.file.FileService;
import com.martinatanasov.management.system.limiter.UserLimitExceeded;
import com.martinatanasov.management.system.limiter.UserLimiterService;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

@Slf4j
@Service
@RequiredArgsConstructor(access = AccessLevel.PACKAGE)
class ImageServiceImpl implements ImageService {

    private final UserLimiterService userLimiterService;
    private final FileService fileService;

    @Override
    public ImageResult saveImage(String userId, String originalFilename, byte[] data) {
        validateUser(userId);
        validateData(data);

        String extension = ImageFormat.formatOf(originalFilename);
        ImageFormat format = ImageFormat.detect(data);
        if (!format.extension().equals(extension)) {
            throw new UnsupportedImageFormatException(
                    "File extension '" +
                            extension +
                            "' does not match the actual image content: " +
                            format.extension());
        }

        return process(userId, data, format);
    }

    @Override
    public ImageResult convertImage(String userId, String imageId, String targetFormat) {
        validateUser(userId);
        if (targetFormat == null || targetFormat.isBlank()) {
            throw new UnsupportedImageFormatException("Target format must not be empty");
        }
        String normalized = targetFormat.toLowerCase(Locale.ROOT).trim();
        if ("jpeg".equals(normalized)) {
            normalized = "jpg";
        }
        final String extension = normalized;
        ImageFormat format = ImageFormat.supported().stream()
                .filter(candidate -> candidate.extension().equals(extension))
                .findFirst()
                .orElseThrow(() -> new UnsupportedImageFormatException(
                        "Unsupported target format: " +
                                targetFormat +
                                ", supported formats are: jpg, png, webp, gif, bmp"));

        byte[] source = fileService.read(imageId);
        return process(userId, source, format);
    }

    @Override
    public byte[] getImage(String imageId) {
        byte[] data = fileService.read(imageId);
        ImageFormat.detect(data);
        return data;
    }

    @Override
    public void deleteImage(String imageId) {
        if (!fileService.delete(imageId)) {
            throw new UnsupportedImageTypeException("Image not found: " + imageId);
        }
    }

    @Override
    public List<String> listImages() {
        return fileService.list().stream()
                .map(path -> path.getFileName().toString())
                .toList();
    }

    private ImageResult process(String userId, byte[] data, ImageFormat targetFormat) {
        BufferedImage image;
        try {
            image = decode(data);
        } catch (IOException e) {
            log.error("Cannot decode image: {}", e.getMessage());
            return new ImageResult.Failure("Cannot decode image");
        }
        Objects.requireNonNull(image, "Image data could not be decoded");

        if (!userLimiterService.canConvert(userId)) {
            throw new UserLimitExceeded("User token limit exceeded: " + userId);
        }

        byte[] encoded = encode(image, targetFormat);
        Path stored = fileService.store(encoded, targetFormat);
        String imageId = stored.getFileName().toString();
        return new ImageResult.Success(new ImageDto(imageId, String.valueOf(userLimiterService.getRemainingTokens(userId))));
    }

    private BufferedImage decode(byte[] data) throws IOException {
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) {
                throw new IOException("No ImageIO reader registered for the image data");
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(input);
                return reader.read(0);
            } finally {
                reader.dispose();
            }
        }
    }

    private byte[] encode(BufferedImage image, ImageFormat format) {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try {
            boolean written = ImageIO.write(image, format.extension(), output);
            if (!written) {
                throw new UnsupportedImageFormatException("No ImageIO writer registered for format: " + format.extension());
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot encode image to " + format.extension(), e);
        }
        return output.toByteArray();
    }

    private void validateUser(String userId) {
        if (userId == null || userId.isBlank()) {
            throw new IllegalArgumentException("User id must not be empty");
        }
    }

    private void validateData(byte[] data) {
        if (data == null || data.length == 0) {
            throw new UnsupportedImageTypeException("Uploaded image data is empty");
        }
    }

}