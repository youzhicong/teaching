package org.dromara.system.domain;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;
import org.dromara.common.mybatis.core.domain.BaseEntity;

/** 关联教学内容与交互模型的课例。 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("edu_lesson")
public class EduLesson extends BaseEntity {

    /** 课例编号 */
    @TableId("lesson_id")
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
