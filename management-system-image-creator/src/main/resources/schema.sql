CREATE SEQUENCE IF NOT EXISTS images_id_seq START WITH 1 INCREMENT BY 5;

CREATE TABLE IF NOT EXISTS images
(
    id         BIGINT       NOT NULL DEFAULT NEXTVAL('images_id_seq'),
    image_id   VARCHAR(255) NOT NULL,
    user_id    VARCHAR(150) NOT NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version    BIGINT       NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT uq_images_image_id UNIQUE (image_id)
);

CREATE INDEX IF NOT EXISTS idx_images_user_id ON images (user_id);
CREATE INDEX IF NOT EXISTS idx_images_created_at ON images (created_at);