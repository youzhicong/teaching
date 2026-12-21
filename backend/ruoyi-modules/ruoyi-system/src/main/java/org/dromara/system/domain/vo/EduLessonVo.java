package org.dromara.system.domain.vo;

import io.github.linpeilie.annotations.AutoMapper;
import lombok.Data;
import org.dromara.system.domain.EduLesson;

import java.io.Serial;
import java.io.Serializable;

/** 课堂与管理端共用的课例展示数据。 */
@Data
@AutoMapper(target = EduLesson.class)
public class EduLessonVo implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    /** 课例编号 */
    private Long lessonId;

    /** 前端模型标识 */
    private String scene;

    /** 学科 */
    private String subject;

    /** 学段 */
    private String stage;

    /** 课例标题 */
    private String title;

    /** 教材参考 */
    private String book;

    /** 导学问题 */
    private String summary;

    /** 是否公开展示 */
    private Boolean published;

}
