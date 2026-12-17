package com.martinatanasov.management.system.image;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;

/**
 * Sample image bytes for the tests. Every image is a real encoding, because
 * ImageFormat identifies the type from the magic bytes rather than the file name.
 */
final class TestImages {

    private static final int WIDTH = 64;
    private static final int HEIGHT = 64;

    private TestImages() {
    }

    static byte[] png() {
        return encode("png");
    }

    static byte[] jpg() {
        return encode("jpg");
    }

    static byte[] bmp() {
        return encode("bmp");
    }

    private static byte[] encode(String format) {
        BufferedImage image = new BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_RGB);

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            if (!ImageIO.write(image, format, out)) {
                throw new IllegalStateException("No ImageIO writer for format: " + format);
            }
            return out.toByteArray();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }

}
