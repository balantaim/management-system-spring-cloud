package com.martinatanasov.management.system.image;

import lombok.extern.slf4j.Slf4j;

import javax.imageio.ImageIO;
import javax.imageio.spi.IIORegistry;
import javax.imageio.spi.ImageReaderSpi;
import java.util.Locale;
import java.util.Set;

/**
 * Supported image formats: jpg, png, webp, gif, bmp.
 * Detection is content-based (magic bytes), the extension is derived from the detected format.
 */
@Slf4j
public enum ImageFormat {

    JPG("jpg"),
    PNG("png"),
    WEBP("webp"),
    GIF("gif"),
    BMP("bmp");

    private static final Set<ImageFormat> SUPPORTED = Set.of(JPG, PNG, WEBP, GIF, BMP);

    static Set<ImageFormat> supported() {
        return SUPPORTED;
    }

    private final String extension;

    ImageFormat(String extension) {
        this.extension = extension;
    }

    public String extension() {
        return extension;
    }

    static ImageFormat detect(byte[] data) {
        if (data == null || data.length < 2) {
            throw new UnsupportedImageFormatException("Image data is empty or too short");
        }
        if (isJpeg(data)) {
            return JPG;
        }
        if (isPng(data)) {
            return PNG;
        }
        if (isGif(data)) {
            return GIF;
        }
        if (isBmp(data)) {
            return BMP;
        }
        if (isWebp(data)) {
            return WEBP;
        }
        throw new UnsupportedImageFormatException("Unsupported image format, supported formats are: jpg, png, webp, gif, bmp");
    }

    static String formatOf(String filename) {
        if (filename == null) {
            throw new UnsupportedImageFormatException("Filename must not be null");
        }
        String lower = filename.toLowerCase(Locale.ROOT);
        int dot = lower.lastIndexOf('.');
        if (dot < 0 || dot == lower.length() - 1) {
            throw new UnsupportedImageFormatException("Filename has no extension: " + filename);
        }
        String extension = lower.substring(dot + 1);
        return SUPPORTED.stream()
                .filter(format -> format.extension.equals(extension))
                .findFirst()
                .map(ImageFormat::extension)
                .orElseThrow(() -> new UnsupportedImageFormatException(
                        "Unsupported file type: " + extension
                                + ", supported types are: jpg, png, webp, gif, bmp"));
    }

    /**
     * Registers the TwelveMonkeys readers so formats that are not built into the JDK
     * (webp, gif, bmp, jpeg) can be read by ImageIO.
     */
    static void registerProviders() {
        ImageIO.scanForPlugins();
        IIORegistry registry = IIORegistry.getDefaultInstance();
        for (String spiClassName : new String[]{
                "com.twelvemonkeys.imageio.plugins.jpeg.JPEGImageReaderSPI",
                "com.twelvemonkeys.imageio.plugins.bmp.BMPImageReaderSPI"}) {
            tryRegister(registry, spiClassName);
        }
    }

    private static void tryRegister(IIORegistry registry, String spiClassName) {
        try {
            Class<?> spiClass = Class.forName(spiClassName);
            ImageReaderSpi spi = (ImageReaderSpi) spiClass.getDeclaredConstructor().newInstance();
            registry.registerServiceProvider(spi);
        } catch (Exception e) {
            // Provider not present on the classpath - the built-in JDK support is used instead
            log.error("Error: {}", e.getMessage());
        }
    }

    private static boolean isJpeg(byte[] data) {
        return match(data, 0, new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF});
    }

    private static boolean isPng(byte[] data) {
        return match(data, 0, new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A});
    }

    private static boolean isGif(byte[] data) {
        return match(data, 0, "GIF89a".getBytes()) || match(data, 0, "GIF87a".getBytes());
    }

    private static boolean isBmp(byte[] data) {
        return match(data, 0, new byte[]{0x42, 0x4D});
    }

    private static boolean isWebp(byte[] data) {
        return data.length >= 12
                && match(data, 0, "RIFF".getBytes())
                && match(data, 8, "WEBP".getBytes());
    }

    private static boolean match(byte[] data, int offset, byte[] signature) {
        if (data.length < offset + signature.length) {
            return false;
        }
        for (int i = 0; i < signature.length; i++) {
            if (data[offset + i] != signature[i]) {
                return false;
            }
        }
        return true;
    }

}